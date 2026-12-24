# Event databases

`derbynet-event` makes one database per event, all starting from the same
template (groups, awards, scenes, screens, settings; no racers).  Install it on
the server once:

```bash
sudo install -m 755 /opt/derbynet-fork/extras/events/derbynet-event /usr/local/bin/
```

```bash
sudo derbynet-event template /path/to/configured/derbynet.sqlite3
sudo derbynet-event new 2027/pack525-january "Cub Scout Pack 525"
```

* **Switching:** Set-Up page > Choose Database.  Open screens follow by themselves.
  Finish or stop racing before switching.
* **License cards** show the name given to `new`, kept in the RaceInfo key
  `card-pack_name`.  A `pack_name` in `local/config-card.inc` would override it
  for every event, so don't set one there.
* Making a new template keeps the old one beside it, and doesn't change events
  that already exist.
