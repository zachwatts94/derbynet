# ExtractKFromRGB(this=rdi, rgb=rsi, size=edx, erase=ecx) with rows walked properly
.text
f:  push %rbp
    mov %rsp,%rbp
    push %rbx
    push %r12
    push %r13
    push %r14
    xor %eax,%eax
    test %rsi,%rsi
    je 9f
    mov 0x2f4(%rdi),%r12d      # width in pixels
    mov %rsi,%rbx
    movslq %edx,%r13
    mov %ecx,%r14d
    mov %r13,%rdi
    movabs $0x403e10,%rax      # operator new[]
    call *%rax
    mov %rax,%rdi
    mov %rax,%r8
    mov %r13,%rcx
    mov $0xff,%eax
    cld
    rep stosb
    lea 3(%r12,%r12,2),%r9d    # row stride: (3w+3) & ~3
    and $-4,%r9d
    xor %r10d,%r10d            # row start
1:  mov %r10,%r11
    mov %r12d,%ecx
2:  lea 3(%r11),%rax
    cmp %r13,%rax
    jg 8f
    movzwl (%rbx,%r11),%eax
    orb 2(%rbx,%r11),%al
    test %eax,%eax
    jne 3f
    movw $0,(%r8,%r11)
    movb $0,2(%r8,%r11)
    test %r14b,%r14b
    je 3f
    movw $-1,(%rbx,%r11)
    movb $-1,2(%rbx,%r11)
3:  add $3,%r11
    dec %ecx
    jne 2b
    add %r9,%r10
    cmp %r13,%r10
    jl 1b
8:  mov %r8,%rax
9:  pop %r14
    pop %r13
    pop %r12
    pop %rbx
    pop %rbp
    ret
