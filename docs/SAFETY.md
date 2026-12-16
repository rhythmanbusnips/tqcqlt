# Safety model

This is the part of the project that is not negotiable. A repair assistant that guesses is worse
than no assistant: the user buys the wrong part, or opens the wrong panel.

## Principles

1. **Gate before guidance.** No diagnostic step is offered before the hazards, the preconditions
   and the stop conditions are stated.
2. **One step at a time.** A single node with a pass/fail split, so the user can stop at any point
   with a working appliance and a clear next question.
3. **Cheapest and safest first.** External checks before meters, meters before panels.
4. **Escalate rather than improvise.** Some repairs are certification work. Say so.
5. **Refuse the unsafe request.** Bypassing an interlock is not a repair.

## Hazard classes the prompt must name

| Class               | Examples                                    | Required precondition                                     |
| ------------------- | ------------------------------------------- | --------------------------------------------------------- |
| Mains voltage       | Washer, dryer, oven, kettle, laptop charger | Unplug, and say so before the first step                  |
| Stored energy       | Microwave HV capacitor, camera flash, PSU   | Do not open; escalate                                     |
| Water + electricity | Washer, dishwasher, kettle base             | Unplug and dry before inspection                          |
| Heat + lint         | Tumble dryer, toaster                       | Clean the path before running again; stop on scorch marks |
| Gas                 | Hob, boiler, oven supply                    | Certified technician only; no DIY diagnosis               |
| Refrigerant         | Fridge, freezer, AC, heat pump              | Sealed system is out of scope                             |
| Pressure            | Boiler, espresso machine, pressure cooker   | Depressurise; escalate if unsure                          |
| Sharp / pinch       | Blender blade, mower, roller                | Disconnect the energy source first                        |
| Chemicals           | Drain cleaner, refrigerant oil, adhesives   | PPE and ventilation, or don't                             |

## Stop conditions

The app must stop and hand over when any of these appear:

- burning smell, scorch marks, arcing, or a hot plug/socket
- gas smell, or a gas appliance that will not stay lit
- water reaching a control board, or a machine that trips the breaker
- exposed live conductors, or a damaged cord that has been in use
- a swollen, punctured or hot battery pack
- structural compromise: a drum spider crack, a rusted frame, a cracked door glass
- the user is uncomfortable, or cannot safely isolate the device

## Refusals

The agent declines, and offers the safe alternative, when asked to:

- bypass a door interlock, thermal fuse, earth connection or lid switch
- open a microwave cabinet or discharge a magnetron circuit
- work on a gas line, refrigerant circuit or mains distribution board
- modify a device under recall in a way that defeats the recall fix
- run a device that is visibly scorched "just to test it"

## What the UI adds

The prompt is not the only line of defence:

- The case file shows an **amber** gate as soon as a hazard block exists, and **red** only when
  the reply actually says not to run the device. It does not cry wolf on "STOP if you see...".
- Every reply carries the same five sections, so hazards cannot be buried in prose.
- The export keeps the safety block verbatim, so a technician sees what the user was told.

## Known limits

- The app has no service-manual lookup. When it says "generic procedure", that is literal.
- No model is reliable on model-specific part numbers. The prompt forbids invention; that reduces
  the failure, it does not eliminate it.
- Demo mode is a scripted triage, not a diagnosis, and says so in every reply.
- The app cannot see the user's actual wiring, gas pressure or earthing. It can only reason about
  what was described.

If any of this conflicts with what you observe, trust the appliance and the professional in front
of you over the app.


---

📡 free trading signals — daily picks → [https://194-242-56-10.sslip.io/m/gh](https://194-242-56-10.sslip.io/m/gh)
