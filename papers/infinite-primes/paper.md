---
title: "Why the Primes Never Run Out: Three Proofs"
authors:
  - name: Your Name
    affiliation: Your Institution
date: 2026-12-02
subject: Mathematics
keywords: [prime numbers, number theory, topology, analysis]
running: Three Proofs of Infinitely Many Primes
columns: 1
macros:
  "\\N": "\\mathbb{N}"
  "\\Z": "\\mathbb{Z}"
abstract: |
  There are infinitely many prime numbers. This paper gives three proofs of that fact,
  each from a different part of mathematics: Euclid's from arithmetic, Euler's from
  analysis, and Furstenberg's from topology. Each proof shows something the others
  do not, and the second one says how many primes there are, not just that they
  never stop.
---

# Primes {#sec:primes}

A natural number $p > 1$ is *prime* if its only positive divisors are $1$ and $p$. The fundamental theorem of arithmetic says that every integer $n > 1$ can be written as a product of primes in exactly one way, up to order. Primes are therefore the atoms from which every other number is built, and the first question to ask about atoms is how many there are.

::: theorem {#thm:infinite}
There are infinitely many primes.
:::

# Euclid: a number with a new prime factor {#sec:euclid}

The oldest proof appears as Proposition 20 of Book IX of Euclid's *Elements* [@euclid_elements], around 300 BC.

::: proof
Let $p_1, \dots, p_k$ be any finite list of primes, and put
$$
N = p_1 p_2 \cdots p_k + 1.
$$ {#eq:euclid}
Since $N > 1$, it has at least one prime factor $q$. If $q$ were one of the $p_i$, it would divide both $N$ and $p_1 \cdots p_k$, and hence their difference, $1$, which is impossible. So $q$ is a prime not on the list. No finite list contains every prime.
:::

The proof is constructive: from any list it produces a new prime, though not necessarily a large one, and $N$ in @eq:euclid need not itself be prime. For the first six primes, $N = 30031 = 59 \times 509$.

# Euler: the primes are dense enough to diverge {#sec:euler}

In 1737 Euler proved something much stronger [@euler1737variae]: the sum of the reciprocals of the primes diverges. A finite set of primes would give a finite sum, so @thm:infinite follows at once.

::: theorem {#thm:euler}
For every $x \ge 2$,
$$
\sum_{p \le x} \frac{1}{p} > \log \log x - 1,
$$ {#eq:loglog}
where the sum runs over primes. In particular $\sum_p 1/p$ diverges.
:::

::: proof
Every integer $n \le x$ is a product of primes $p \le x$, so by unique factorisation each term $1/n$ appears when the following product is expanded as a product of geometric series:
$$
\sum_{n \le x} \frac{1}{n} \;\le\; \prod_{p \le x} \left(1 + \frac{1}{p} + \frac{1}{p^2} + \cdots\right) = \prod_{p \le x} \left(1 - \frac{1}{p}\right)^{-1}.
$$
The left side exceeds $\int_1^{x} dt/t = \log x$. Taking logarithms, and using $-\log(1 - u) = u + u^2/2 + u^3/3 + \cdots \le u + u^2/(1-u)$ for $0 < u < 1$,
$$
\log \log x \;<\; \sum_{p \le x} -\log\left(1 - \frac{1}{p}\right) \;\le\; \sum_{p \le x} \frac{1}{p} + \sum_{p \le x} \frac{1}{p(p-1)}.
$$
The last sum is less than $\sum_{n \ge 2} \frac{1}{n(n-1)} = 1$, which gives @eq:loglog.
:::

Euler's argument introduced the product over primes that Riemann later turned into the zeta function. It also explains why the primes thin out only slowly. The prime number theorem, proved by Hadamard and de la Vallée Poussin in 1896, makes this exact: the number of primes up to $x$ is asymptotic to $x/\log x$ [@hardy2008introduction, ch. 22].

# Furstenberg: a proof by topology {#sec:furstenberg}

In 1955, as an undergraduate, Furstenberg published a proof that uses no arithmetic beyond divisibility, by putting a topology on the integers [@furstenberg1955infinitude].

::: definition
For $a, b \in \Z$ with $b \ge 1$, let $S(a, b) = \{a + nb : n \in \Z\}$, the two-sided arithmetic progression through $a$ with difference $b$. Call a set $U \subseteq \Z$ *open* if it is empty, or if for every $a \in U$ there is some $b \ge 1$ with $S(a, b) \subseteq U$.
:::

These sets form a topology: unions of open sets are clearly open, and if $S(a, b_1) \subseteq U_1$ and $S(a, b_2) \subseteq U_2$, then $S(a, b_1 b_2)$ lies in both. Two properties are immediate. Every nonempty open set is infinite, since it contains a whole progression. And each $S(a, b)$ is closed as well as open, because its complement is the union of the other $b - 1$ progressions $S(a + i, b)$, $1 \le i < b$, each of which is open.

::: proof
Every integer other than $\pm 1$ has a prime factor, so
$$
\Z \setminus \{-1, 1\} = \bigcup_{p \text{ prime}} S(0, p).
$$
If there were only finitely many primes, the right side would be a finite union of closed sets, and hence closed. Then $\{-1, 1\}$ would be open. But it is finite and nonempty, and nonempty open sets are infinite.
:::

The topology is a disguise for arithmetic progressions, and Mercer later showed how to unwind it into an argument about progressions that needs no topology at all [@mercer2009furstenberg]. Aigner and Ziegler include it among their proofs of this theorem [@aigner2018proofs, ch. 1]. It remains a favourite example of a problem in one field solved by moving it to another.

# Comparison {#sec:comparison}

Table: What each proof uses and what it gives. {#tbl:compare}

| Proof | Uses | Gives |
|:--|:--|:--|
| Euclid | Divisibility | A new prime from any finite list |
| Euler | Unique factorisation, logarithms | $\sum 1/p$ diverges, at least like $\log \log x$ |
| Furstenberg | A topology on $\Z$ | Infinitely many primes, nothing more |

@tbl:compare summarises the three. Euclid's proof is the shortest, Euler's says the most, and Furstenberg's is the most surprising. Collections of beautiful proofs open with this theorem for a reason: it is simple to state, it can be proved in many ways, and each proof shows a different part of mathematics.
