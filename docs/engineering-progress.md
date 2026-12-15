# Engineering progress

Updated 2026-12-15. Development branch: elvora-next. Previous generation: archive/previous-generation. Never treat a roadmap number as release readiness.

| Part | State | Evidence / remaining work |
|---|---|---|
| 1 | Partial | Roadmap preserved in f72f447c2fbd3e193cf306530b222801eb26a04e; repository layout, identity and versioning acceptance pending. |
| 2–4 | Partial | Architecture and Fedora 45 selection recorded; exact locks and license review pending. |
| 5–6 | Tested, acceptance pending | Actions runs 49605960384 and 49606866818 succeeded; reproducibility and release packaging pending. |
| 7–9 | Partial | Atomic architecture and CI implemented; full image reproducibility and rollback not verified. |
| 10 | Partial | AMD64 boot passed in run 49612899136; later regression, ARM64 and full gate pending. |
| 11–13 | Implemented, blocked | Run 49629972267 failed boot validation; CI 49629972179 passed. Guest reached local-fs and sysinit; elvora-boot-check.service failed. Exact failing command unknown. |
| 14–200 | Not accepted | Do not advance until earlier gates are resolved. |

## Active regression
Commit bf1730b535215d55bf65cff680f51ae3a85ddd7d enables command tracing and journal+console diagnostics for boot validation. All existing assertions and final marker remain mandatory. SELinux remains unchanged. Await new QEMU evidence before choosing a functional fix. A separate AVC for chcon is observed but causality is not established.
