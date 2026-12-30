---
title: "Free Will and the Consequence Argument"
authors:
  - name: Your Name
    affiliation: Your Institution
date: 2026-11-24
subject: Philosophy
keywords: [free will, determinism, compatibilism, moral responsibility]
running: The Consequence Argument
citations: author-year
abstract: |
  The Consequence Argument claims that if determinism is true, nobody can ever act
  otherwise than they do. This paper states the argument, identifies the rule of
  inference on which it turns, and surveys the three main responses: rejecting the
  rule, denying that freedom requires alternatives, and shifting attention from
  metaphysics to the practice of holding one another responsible.
---

# The argument {#sec:argument}

Determinism is the thesis that the state of the world at any one time, together with the laws of nature, fixes the state of the world at every later time. Van Inwagen put the worry it raises in one sentence:

> If determinism is true, then our acts are the consequences of the laws of nature and events in the remote past. But it is not up to us what went on before we were born, and neither is it up to us what the laws of nature are. Therefore, the consequences of these things (including our present acts) are not up to us. [@vaninwagen1983essay, p. 16]

Write $N p$ for "$p$ is true, and nobody has, or ever had, any choice about whether $p$". Let $P_0$ describe the remote past, $L$ the laws, and $P$ any true statement about the present, such as that you are reading this sentence. Determinism says that $\Box((P_0 \wedge L) \to P)$. The argument then needs two rules:

- **Rule α.** From $\Box p$, infer $Np$. Nobody has a choice about necessary truths.
- **Rule β.** From $Np$ and $N(p \to q)$, infer $Nq$. Powerlessness is passed along by implication.

From $N(P_0 \wedge L)$, which seems undeniable, and $N((P_0 \wedge L) \to P)$, which follows from determinism by α, rule β yields $NP$. Since $P$ was arbitrary, nobody has a choice about anything.

# Responses {#sec:responses}

## Reject rule β

Rule β looks like a principle of logic, but it is not obviously valid. McKay and Johnson showed that, on the natural reading of $N$, β implies a principle of *agglomeration* (from $Np$ and $Nq$, infer $N(p \wedge q)$) that has counterexamples [@mckay1996beta]. Suppose I could have tossed a coin but did not. I had no choice about its not landing heads, since tossing it would not have guaranteed heads, and for the same reason no choice about its not landing tails. Yet I did have a choice about its landing neither: tossing it would have made that false. Defenders have since proposed repaired versions of β, and whether one of them is both valid and strong enough is still debated.

Lewis took a different line [@lewis1981laws]. A compatibilist can say that I *could* have done otherwise in a weak sense: I was able to do something such that, had I done it, one of the actual laws would have been broken just beforehand. I cannot break a law; it is just that had I acted differently, a small divergence from the actual laws would have led up to my act. Whether this "local miracle" ability is the kind of ability freedom needs is the heart of the disagreement.

## Deny that freedom needs alternatives

Frankfurt's cases change the subject [@frankfurt1969alternate]. Imagine that Black wants Jones to perform some action and has secretly arranged to intervene, by manipulating Jones's brain, if Jones shows any sign of choosing otherwise. As it happens, Jones chooses the action on his own and Black never acts. Jones could not have done otherwise, yet he seems fully responsible. If so, the Consequence Argument may be sound but beside the point: responsibility requires that an act flow from the agent in the right way, not that alternatives were open.[^flicker]

[^flicker]: Critics reply that Jones still has a "flicker of freedom": the ability to *begin* to choose otherwise, which is what would trigger Black. Whether such flickers are robust enough to ground responsibility has generated a large literature of its own.

## Change the question

Strawson argued that the debate starts in the wrong place [@strawson1962freedom]. Our practices of resentment, gratitude and blame are not conclusions drawn from a theory of causation; they are part of what it is to treat one another as persons. No discovery about determinism could give us reason to abandon them wholesale, because the reasons we have for or against blaming someone are found inside those practices, in excuses, coercion and incapacity, not outside them.

# Conclusion

Table: How each response treats the argument. {#tbl:responses}

| Response | Is the argument valid? | Does it threaten responsibility? |
|:--|:--|:--|
| Reject rule β | No, or not shown | No |
| Frankfurt cases | Possibly | No: alternatives are not required |
| Strawson | Beside the point | No: responsibility is a practice |
| Incompatibilism | Yes | Yes, if determinism is true |

@tbl:responses summarises the positions. The Consequence Argument is valuable less for its conclusion than for its precision: by isolating rule β it shows exactly where a compatibilist must push back, and by contrast it shows what Frankfurt and Strawson change when they decline to fight on that ground.
