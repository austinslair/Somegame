# Finding the cause

## Method
1. Reproduce it in a view or test you can repeat.
2. Write down everything the symptom tells you: only far away? only from the side? only at night? only on the device?
3. Form one explanation that covers all of it. If part is left over, keep looking.
4. Test the explanation with the smallest change that should make it better or worse.
5. Fix it where it starts, then search for the same mistake elsewhere. If one cornice ends at the height of its wall, others do too.
6. Check with the known-bad case that your checker really sees the fault, then with the fixed one.

## From symptom to usual cause
| You see | Usual cause |
|---|---|
| Two colours flickering or mixed in stripes | Two faces in the same plane. Give one of them the space, or end one under the other |
| Flicker only far away | Faces too close for the depth buffer at that distance. Resolution gets worse with the square of distance and with a nearer near plane |
| Windows or walls seen behind a panel | The panel stands in front of a front that is still there. Remove that front and fill the gap |
| Ragged or dashed edges in a depth lookup | A fixed tolerance smaller than one texel's step in depth |
| Something glows or washes out | Added instead of mixed; or gamma applied twice |
| Black patches, holes that spread | A NaN: power or root of a slightly negative number, division by zero, normalising a zero vector |
| Everything near a lamp looks flat | Light stored without direction |
| A prop floats or sinks | Origin not at its foot, or placed at the wrong ground height; no contact shadow |
| Jitter when standing | Two floors a few centimetres apart, or a collider that differs from the model |
| Inside-out or missing faces | Winding order against the normal |
| A line or macro silently has no effect | A comment that swallowed the rest of the line; a macro broken by a newline |
| Builds here, fails there | Another compiler: narrowing, missing includes, stricter shader rules. Run the target's compiler or its strict flags before pushing |
| Shader differs between machines | Precision, undefined branches, uninitialised values |
| Killed without a message | Out of memory. Work in strips; run fewer jobs at once |
| Tests fail at start | Missing data file. Read the last line of the log before blaming the change |

## Rules worth keeping
- Do not loosen a test to make it pass. If the test is wrong, say why and correct what it checks.
- Remove code that does nothing. Leftovers mislead the next reader.
- Keep one bug to one change where you can, so that you can tell what fixed it.
