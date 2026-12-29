// Barcode scanner imposes a pretty high CPU load, so can be turned off
// while debugging other issues.
var g_decode_barcodes = true;

var g_trouble_timeout = 0;
function report_trouble(msg) {
  clearTimeout(g_trouble_timeout);
  $("#trouble").empty().text(msg).removeClass('hidden');
  g_trouble_timeout = setTimeout(close_trouble, 6000);
}

function close_trouble() {
  $("#trouble").addClass('hidden');
}

var g_hover_timeout = 0;
function announce_hover(msg) {
  clearTimeout(g_hover_timeout);
  $("#announce-hover").css('display', 'block').removeClass('hidden').text(msg);
  g_hover_timeout = setTimeout(close_announce_hover, 500);
}
function close_announce_hover() {
  $("#announce-hover").fadeOut(500, function() {
    $("#announce-hover").addClass('hidden'); });
}

// Keeps using a camera that's already open, because some phones ask for permission
// each time a page opens one.
function show_camera() {
  if (has_live_camera()) {
    $("#preview")[0].play();
    fit_preview();
    update_scanner();
  } else if (!g_camera_pending) {
    build_device_picker($("#device-picker"), /*include_remote*/false, on_device_selection);
  }
}

function using_landscape() {
  // This reports on the screen, not the viewport
  // return screen.availHeight < screen.availWidth;
  return window.innerHeight < window.innerWidth;
}

function before_show_slide_in() {
  $("#slide-in").stop(true, true);
  if (using_landscape()) {
    $("#slide-in").css({'width': '0px',
                        'height': '100vh',
                        'display': 'none'});
  } else {
    $("#slide-in").css({'height': '0px',
                        'width': '100vw',
                        'display': 'none'});
  }
}
function show_slide_in(afterfn = false) {
  $("#slide-in").css('display', 'block');
  if (using_landscape()) {
    $("#controls-inner").css('margin-left', '0px');
    $("#slide-in").animate({width: $("#slide-in-inner").css('width')}, afterfn);
  } else {
    $("#controls-inner").css('margin-left',
                             ($("#controls").width() - $("#controls-inner").width()) / 2);
    $("#slide-in").animate({height: $("#slide-in-inner").css('height')}, afterfn);
  }
}
function hide_slide_in() {
  // If hiding the #slide-in div in response to a screen orientation change,
  // using_landscape() will report from the current orientation, not the one the
  // div was drawn for.
  var landscape = false;
  var offset = $("#slide-in").offset();
  if (offset.top == 0) {
    landscape = true;
  } else if (offset.left == 0) {
    landscape = false;
  } else {
    landscape = using_landscape();
  }

  if (landscape) {
    $("#slide-in").animate({width: '0px'},
                           function() {  $("#slide-in").css('display', 'none'); });
  } else {
    $("#slide-in").animate({height: '0px'},
                           function() {  $("#slide-in").css('display', 'none'); });
  }
}

function show_racer_list() {
  // The device-picker shows through #racer-list if it's not hidden, for reasons
  // I don't understand.
  $("#camera-div").addClass('hidden');
  $("#racer-list").stop(true, true).show('slide', {direction: 'left'});
}
function hide_racer_list(afterfn = false) {
  $("#camera-div").removeClass('hidden');
  $("#racer-list").stop(true, true).hide('slide', {direction: 'left'}, afterfn);
}

var codeReader = new ZXingBrowser.BrowserMultiFormatOneDReader();

var g_current_racer = {};
// One of:
//  - {} (empty) if no current racer is selected.
//  - { barcode: string }
//  - { racerid: racerid }


// Until a camera has been opened, browsers don't say which cameras there are, so
// the first time just ask for one that faces away from the user.
var g_camera_opened = false;
var g_camera_pending = false;
// True while looking for a barcode, rather than photographing a chosen racer.
var g_scanning = false;
var g_scanner_controls = false;

// Starts or stops looking for barcodes, according to g_scanning.
function update_scanner() {
  if (g_scanner_controls) {
    g_scanner_controls.stop();
    g_scanner_controls = false;
  }
  $("#preview-overlay").toggleClass('hidden', !g_scanning);
  if (g_decode_barcodes && g_scanning && has_live_camera()) {
    g_scanner_controls = codeReader.scan($("#preview")[0], function(result, error) {
      if (result) {
        console.log("Recognized barcode:", result);
        on_recognized_barcode(result);
      }
    });
  }
}

function on_video_size() {
  fit_preview();
  update_scanner();
}

function fit_preview() {
  var preview = $("#preview")[0];
  if (!preview.videoWidth || !preview.videoHeight) {
    return;
  }
  var max_height = $("#camera-div").height() - $("#device-picker-div").height();
  var aspect = preview.videoWidth / preview.videoHeight;

  if (max_height >= $(window).width() / aspect) {
    console.log('Limiting video preview by width');
    // Display at max width in order not to be too tall
    $("#preview").css({'min-height': 0,
                       'height': 'auto',
                       'min-width': '100%',
                       'margin-left': 'auto'
                      });
  } else {
    console.log('Limiting video preview by HEIGHT');
    var width = max_height * aspect;
    $("#preview").css({'min-height': max_height,
                       'height': max_height,
                       'min-width': width + 'px',
                       'margin-left': ($("#camera-div").width() - width) / 2,
                      });
  }
}

function has_live_camera() {
  var preview = $("#preview")[0];
  return preview.srcObject && preview.srcObject.active && preview.videoWidth > 0;
}

function report_no_camera(reason) {
  report_trouble("Live camera isn't available (" + reason + ").  " +
                 "The photo buttons will open this device's own camera instead.");
}

async function on_device_selection(selectq) {
  // If a stream is already open, stop it.
  var old_stream = document.getElementById("preview").srcObject;
  if (old_stream != null) {
    old_stream.getTracks().forEach(function(track) {
      track.stop();
    });
  }

  mobile_select_refresh($("#device-picker"));

  if (!navigator.mediaDevices) {
    report_no_camera("this page needs https");
    return;
  }

  let device_id = g_camera_opened ? selectq.find(':selected').val() : '';
  let video_constraint = {width: {ideal: 1920}, height: {ideal: 1440}};
  if (device_id) {
    video_constraint.deviceId = device_id;
  } else {
    video_constraint.facingMode = 'environment';
  }

  g_camera_pending = true;
  navigator.mediaDevices.getUserMedia({video: video_constraint})
    .then(function(stream) {
      var tracks = stream.getTracks();
      if (tracks.length < 1) {
        report_no_camera("no video");
        return;
      }
      $("#preview")[0].srcObject = stream;
      $("#preview")[0].play();

      if (!g_camera_opened) {
        // Now the browser will list the cameras; show the one in use.
        video_devices(tracks[0].getSettings().deviceId, function(found, options) {
          if (found) {
            g_camera_opened = true;
            selectq.empty().append(options);
            mobile_select_refresh(selectq);
          }
        });
      }

    })
    .catch(function(error) {
      console.error('camera', error);
      report_no_camera(error.name == 'NotAllowedError' ? "permission was not given" : error.name);
    })
    .then(function() { g_camera_pending = false; });
}

function on_recognized_barcode(result) {
  if (!g_scanning || g_current_racer['barcode'] == result.text) {
    return;
  }
  if (!result.text.startsWith("PWD")) {
    console.log("Rejecting false barcode ", result.text);
    return;
  }
  g_current_racer = {barcode: result.text};

  before_show_slide_in();

  $("#flash-overlay").css({display: 'block'}).fadeOut(800);
  $("#beep")[0].play();

  $.ajax('action.php',
         {type: 'GET',
          data: {query: 'racer.list',
                 barcode: result.text
                },
          success: function(json) {
            if (g_in_camera) {
              set_current_racer(json);
              show_slide_in();
            }
          }
         });
}

// json is the result of a racer.list query with arguments intended to narrow to
// a single racer.
function set_current_racer(json) {
  // firstname, lastname, carnumber, carname, note_from, headshot, car_photo,
  // classid, class, rankid, rank, passed, seq
  if (json['racers'].length == 0) {
    report_trouble('No racer identified');
  } else {
    var racer = json['racers'][0];
    $("#racer-div").text(racer.firstname + " " + racer.lastname +
                         "  " + racer.carnumber + " " + racer.carname);
    update_thumbnail('head', racer.headshot);
    update_checked_in(racer.passed);
    update_thumbnail('car',  racer.car_photo);
  }
}


function dismiss_greetings() {
  $("#greetings-background").addClass('hidden');
  show_camera();
}

var g_autocrop = true;
function on_autocrop_button_click() {
  g_autocrop = ! g_autocrop;
  $("#autocrop-button").toggleClass('passed', g_autocrop);
  announce_hover('Autocrop is ' + (g_autocrop ? "ON" : "OFF"));
}

const MAX_PHOTO_SIZE = 1920;

function capture_photo(repo) {
  if (has_live_camera()) {
    var preview = $("#preview")[0];
    upload_picture(preview, preview.videoWidth, preview.videoHeight, repo, g_current_racer);
  } else {
    // Without live video, let the phone's own camera take the picture.  That
    // needs neither https nor permission for this page to use the camera.
    var racer = g_current_racer;
    $("#device-camera").val('').off('change').on('change', function() {
      if (this.files.length > 0) {
        upload_file(this.files[0], repo, racer);
      }
    }).trigger('click');
  }
  return false;
}

function upload_file(file, repo, racer) {
  var url = URL.createObjectURL(file);
  var img = new Image();
  img.onload = function() {
    upload_picture(img, img.naturalWidth, img.naturalHeight, repo, racer);
    URL.revokeObjectURL(url);
  };
  img.onerror = function() {
    URL.revokeObjectURL(url);
    report_trouble("That picture can't be read.");
  };
  img.src = url;
}

// source is a <video> or <img> of the given size
function upload_picture(source, width, height, repo, racer) {
  var photo_base_name = 'mobile-' + repo + '-' +
      // Only one of barcode and racerid will be populated
      (racer['barcode'] || '') + (racer['racerid'] || '');

  var scale = Math.min(1, MAX_PHOTO_SIZE / Math.max(width, height));
  var canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);

  canvas.toBlob(function(blob) {
    if (!blob) {
      report_trouble("Couldn't capture a picture; please try again.");
      return;
    }
    // stuff into a form, so server can receive it as a standard file upload
    var form_data = new FormData();
    form_data.append('action', 'photo.upload');
    if (racer['barcode']) {
      form_data.append('barcode', racer['barcode']);
    } else {
      form_data.append('racerid', racer['racerid']);
    }
    form_data.append('repo', repo);
    form_data.append('photo', blob, photo_base_name + ".jpg");
    if (g_autocrop && repo == 'head') {
      form_data.append('autocrop', '1');
    }

    announce_hover('Saving photo...');
    $.ajax('action.php?query=photo.upload-mobile',
           {type: 'POST',
            data: form_data,
            contentType: false,
            processData: false,
            success: function(data) {
              if (data.outcome.summary != 'success') {
                report_trouble('Upload ' + data.outcome.code + ': ' + data.outcome.description);
                console.log('Failed upload', data);
              } else {
                if (data.hasOwnProperty('thumbnail') && racer === g_current_racer) {
                  update_thumbnail(repo, data['thumbnail']);
                }
                if (!g_in_camera) {
                  refresh_racer_list();
                }
              }
            },
            error: function() {
              report_trouble("The photo was NOT saved: couldn't reach the server.  Please try again.");
            }
           });
  }, 'image/jpeg', 0.92);
}


function update_thumbnail(repo, url) {
  if (!url) {
    url = (repo == 'head' ? 'img/photo-headshot.png' : 'img/photo-car.png');
  }

  $("#" + repo + "-button img.thumbnail").remove();
  $("<img/>").addClass('thumbnail').attr('src', url).appendTo($("#" + repo + "-button div"));
}

function update_checked_in(passed) {
  $("#checkin-button").toggleClass('passed', passed);
  $("#checkin-button-text")
    .html(passed
          ? "Racer has<br/><span class='checked-in-status'>PASSED</span><br/>inspection"
          : "Racer has<br/><span class='checked-in-status'>NOT PASSED</span><br/>inspection");
}

function on_checkin_button_click() {
  var was_passed = $("#checkin-button").hasClass('passed');
  var form_data = {action: 'racer.pass',
                   // New value will be opposite of what the control currently shows.
                   value: was_passed ? 0 : 1};
  if (g_current_racer['barcode']) {
    form_data['barcode'] = g_current_racer['barcode'];
  } else {
    form_data['racer'] = g_current_racer['racerid'];
  }
  $.ajax('action.php',
         {type: 'POST',
          data: form_data,
          success: function(json) {
            if (json.outcome.summary == 'success') {
              update_checked_in(!was_passed);
              announce_hover((!was_passed)
                             ? "Racer has PASSED inspection"
                             : "Racer has NOT PASSED inspection");
            } else {
              console.log(json);
              report_trouble(JSON.stringify(json, null, 2));
            }
          }
         });
}

function refresh_racer_list() {
  $.ajax('action.php',
         {type: 'GET',
          data: {query: 'racer.list'},
          success: function(json) {
            var scroll = $("#racer-list").scrollTop();
            $("#racer-list ul").empty();
            for (var ri = 0; ri < json['racers'].length; ++ri) {
              var r = json['racers'][ri];
              var entry = r['firstname'] + " " + r['lastname'];
              if (r['carnumber']) {
                entry += ', ' + r['carnumber'];
              }
              entry += ', ' + r['partition'];
              var done = [];
              if (r['headshot']) done.push('racer photo');
              if (r['car_photo']) done.push('car photo');
              if (r['passed']) done.push('checked in');
              $("<li>").text(entry).attr('racerid', r['racerid'])
                .append($("<p>").text(done.length ? '\u2713 ' + done.join(', ') : 'Nothing done yet'))
                .data('search', entry.toLowerCase())
                .appendTo("#racer-list ul")
                .on('click', function(event) {
                  on_racer_chosen_from_list($(event.currentTarget).attr('racerid'));
                });
            }
            filter_racer_list();
            $("#racer-list").scrollTop(scroll);
          }});
}

// Shows only racers matching every word typed: any part of a name, car number, or den.
function filter_racer_list() {
  var words = $("#racer-search").val().toLowerCase().split(/[\s,]+/);
  var found = 0;
  $("#racer-list li").each(function() {
    var text = $(this).data('search');
    var match = words.every(function(w) { return text.includes(w); });
    $(this).toggle(match);
    found += match;
  });
  $("#no-racers-found").toggleClass('hidden', found > 0);
}

// Going from the list to the camera adds a step to the browser's history, so that
// every way of going "back" returns to the list instead of leaving the page.
var g_in_camera = false;

function enter_camera(scanning) {
  if (g_in_camera) {
    return;
  }
  g_in_camera = true;
  $("#racer-search").blur();
  g_scanning = scanning;
  history.pushState({camera: true}, '');
  before_show_slide_in();
  hide_racer_list(show_camera);
}

function return_to_list() {
  g_in_camera = false;
  g_scanning = false;
  update_scanner();
  hide_slide_in();
  $("#racer-search").val('');
  refresh_racer_list();
  show_racer_list();
}

function on_racer_chosen_from_list(racerid) {
  if (g_in_camera) {
    return;
  }
  g_current_racer = {racerid: racerid};
  enter_camera(/*scanning*/false);

  $.ajax('action.php',
         {type: 'GET',
          data: {query: 'racer.list',
                 racerid: racerid
                },
          success: function(json) {
            if (g_in_camera) {
              set_current_racer(json);
              show_slide_in();
            }
          }
         });
}

function on_scan_barcode_clicked() {
  g_current_racer = {};
  update_thumbnail('head', '');
  update_thumbnail('car', '');
  enter_camera(/*scanning*/true);
}


// There may be multiple resize events too close together for visibility of
// #slide-in to work.
var g_restore_slidein_timeout = false;
function on_resize() {
  if ($("#camera-div").is(':visible')) {
    var slidein = (g_restore_slidein_timeout != false);
    console.log("on_resize sees g_restore_slidein_timeout", g_restore_slidein_timeout);
    clearTimeout(g_restore_slidein_timeout);
    if (!slidein && $("#slide-in").is(':visible')
        && $("#slide-in").width() > 0
        && $("#slide-in").height() > 0) {
      console.log("on_resize believes #slide_in is visible");
      slidein = true;
      hide_slide_in();
    }
    if (slidein) {
      g_restore_slidein_timeout = setTimeout(function() {
        console.log('Sliding in');
        before_show_slide_in();
        show_slide_in(function () { g_restore_slidein_timeout = false; });
      }, 500);
    }
    fit_preview();
  }
}

$(function() {
  // The picture's shape is known only once video arrives, and changes if the
  // phone is turned.
  $("#preview").on('loadedmetadata resize', on_video_size);

  $("#racer-search").on('input', filter_racer_list)
    .on('keydown', function(event) {
      if (event.key == 'Enter') {
        $(this).blur();  // Put the keyboard away
      }
    });

  if (history.state && history.state.camera) {
    // The page was reloaded while showing the camera, but starts with the list.
    history.replaceState(null, '');
  }
  $(window).on('popstate', function() {
    if (g_in_camera) {
      return_to_list();
    }
  });
  $(".banner .back_button").prop('onclick', null).on('click', function() {
    if (!g_in_camera) {
      window.location = 'checkin.php';
    } else {
      history.back();
    }
  });

  if (typeof(navigator.mediaDevices) == 'undefined') {
    $("#trouble").removeClass('hidden');
    if (window.location.protocol == 'http:') {
      var https_url = "https://" + window.location.hostname + window.location.pathname;
      // No timeout
      $("#trouble")
        .empty()
        .append("<p>No camera access is available.  " +
                "The photo buttons will open this device's own camera instead.  " +
                "For live video, switch to <a href='" +  https_url + "'>" + https_url + "</a></p>");
    }
  } else {
    navigator.mediaDevices.ondevicechange = function(event) {
      if (!has_live_camera() && !g_camera_pending && $("#camera-div").is(':visible')) {
        show_camera();
      }
    };
  }
  $(window).resize(on_resize);
});
