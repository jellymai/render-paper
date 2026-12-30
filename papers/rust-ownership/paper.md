---
title: "Ownership Without a Garbage Collector: How Rust Manages Memory"
authors:
  - name: Your Name
    affiliation: Your Institution
date: 2026-12-18
subject: Coding
keywords: [Rust, memory safety, ownership, borrowing, type systems]
running: Ownership Without a Garbage Collector
abstract: |
  Most languages make memory safe by collecting garbage at run time, or leave it to
  the programmer and accept the bugs. Rust takes a third route: it checks, at compile
  time, that every value has exactly one owner and that no reference outlives what it
  points to. This paper explains the three rules behind that check, shows the errors
  they prevent, and describes what the programmer pays for them.
---

# The problem {#sec:problem}

A program that manages memory by hand can go wrong in three classic ways. It can free memory and keep using it (*use after free*), free the same memory twice (*double free*), or forget to free it at all (*leak*). The first two are among the most common sources of security vulnerabilities in C and C++ code.

A tracing garbage collector removes the first two by never freeing anything that is still reachable. The cost is a run-time system that pauses or slows the program, and memory that is reclaimed later than it could be. For an operating system kernel, a browser engine or an embedded controller, that cost is often unacceptable.

Rust [@matsakis2014rust] keeps manual-style memory management, with no collector and deterministic destruction, but has the compiler prove that the three mistakes above cannot happen in safe code. The proof rests on *ownership*, @sec:ownership, and *borrowing*, @sec:borrowing.

# Ownership {#sec:ownership}

Every value in Rust has a single variable that owns it. When the owner goes out of scope, the value is dropped and its memory is released. Assigning a value or passing it to a function *moves* ownership; the old name can no longer be used.

```rust
fn main() {
    let a = String::from("paper");
    let b = a;              // ownership moves to b
    println!("{}", a);      // error: borrow of moved value `a`
}
```

Because only one name ever owns the string, only one drop ever runs, so a double free is impossible. Types that are cheap to duplicate, such as integers, opt out by implementing `Copy`; assigning them copies the bits and leaves both names usable.

## Destruction is deterministic

Dropping happens at a known point, the end of the owner's scope, so Rust uses it for more than memory. Files close, locks unlock and network connections shut when their owners go away. This is the same pattern C++ calls RAII, made the default rather than a discipline.

# Borrowing {#sec:borrowing}

Moving every value in and out of functions would be tiresome, so Rust also lets code *borrow* a value through a reference without taking ownership. The borrow checker enforces one rule, summarised in @tbl:borrow:

> At any moment a value may have either any number of shared references, or exactly one mutable reference, but not both.

Table: What a borrow allows while it is alive. {#tbl:borrow}

| Reference | How many at once | Owner may read | Owner may write |
|:--|:--|:--|:--|
| `&T` (shared) | Any number | Yes | No |
| `&mut T` (mutable) | Exactly one | No | No |

The rule rules out data races by construction: two threads cannot both hold a mutable reference to the same value, and nobody can read a value while somebody else is changing it. It also prevents a subtler single-threaded bug, iterator invalidation:

```rust
let mut v = vec![1, 2, 3];
for x in &v {               // shared borrow of v for the whole loop
    v.push(*x);             // error: cannot borrow `v` as mutable
}
```

Pushing may reallocate the vector and leave the loop's reference dangling. In C++ this compiles and fails at run time; in Rust it does not compile.

## Lifetimes

A reference must never outlive the value it points to. The compiler tracks, for every reference, the region of code during which it is valid, called its *lifetime*. Usually lifetimes are inferred. When a function returns a reference, the signature sometimes has to say which argument it was borrowed from:

```rust
fn longest<'a>(x: &'a str, y: &'a str) -> &'a str {
    if x.len() > y.len() { x } else { y }
}
```

The annotation `'a` promises that the result lives no longer than both inputs. The idea descends from region-based memory management [@tofte1997region], and was first made practical for a C-like language in Cyclone [@grossman2002cyclone].

# The price {#sec:price}

The checker is conservative. Some correct programs are rejected because the compiler cannot see why they are safe: a doubly linked list, where every node is pointed to from two places, is the standard example. For those cases Rust offers `unsafe` blocks, in which the programmer takes responsibility for the invariants, and shared-ownership types such as `Rc<T>` that count references at run time.[^unsafe]

[^unsafe]: The standard library itself is built on small amounts of `unsafe` code wrapped in safe interfaces. RustBelt [@jung2018rustbelt] gives a formal proof that several of these interfaces are sound.

The other cost is learning. Programmers coming from garbage-collected languages report a period of "fighting the borrow checker" before the rules become habits [@klabnik2023rust]. What they get in return is a class of bugs that no longer needs testing for, because it no longer compiles.

# Conclusion

Rust's ownership rules move memory safety from run time to compile time. A value has one owner, a borrow is either shared or exclusive, and no reference outlives its value. Together these remove use after free, double free and data races from safe code, without a garbage collector.
