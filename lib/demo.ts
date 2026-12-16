// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
/**
 * Demo mode.
 *
 * Runs when no API key is configured. It is a small, honest rule-based triage:
 * it does NOT pretend to be the model. Its job is to prove the UI, the safety
 * gate and the streaming path work before anyone spends a cent on tokens.
 */

const BANNER =
  "> **DEMO MODE** — no model key is configured, so this is a scripted triage, not a real diagnosis. Add `AI_GATEWAY_API_KEY` or `OPENAI_API_KEY` to `.env.local` for the full agent.\n";

interface Rule {
  match: RegExp;
  device: string;
  hypothesis: string;
  confidence: number;
  hazard: string;
  step: string;
  need: string;
}

const RULES: Rule[] = [
  {
    match: /\b(?:wash(?:ing)?\s*machine|washer|laundry)\b/i,
    device: "Washing machine (front or top load)",
    hypothesis: "Unbalanced load or worn drum bearing / foreign object in drum or pump",
    confidence: 45,
    hazard:
      "**Unplug before opening anything.** Water plus mains voltage. **STOP** if you see water near the control board, smell burning, or the machine trips the breaker.",
    step: "Empty the drum completely and, with the machine **unplugged**, spin the drum by hand in both directions.\n\n- **Pass:** smooth, quiet, light resistance.\n- **Fail — grinding:** bearing or foreign object.\n- **Fail — loose/rocking:** worn bearing or spider arm.\n- **Fail — won't turn:** belt or motor coupling.",
    need: "Report: (a) does it grind by hand, (b) is there play if you lift the drum edge, (c) the model number from the door-frame or lid label.",
  },
  {
    match: /dish\s*washer|dishwasher/i,
    device: "Dishwasher",
    hypothesis: "Clogged filter / drain path, or failed drain pump",
    confidence: 55,
    hazard:
      "**Kill power at the breaker and shut the water supply** before removing panels. Standing water may be hot and contaminated. **STOP** if there is water under the machine near wiring.",
    step: "Pull the bottom rack and twist out the filter assembly. Rinse it in the sink and check the sump for glass, seeds or a utensil.\n\n- **Pass:** filter clear, water drains from the sump.\n- **Fail:** debris found — clean and retest a short cycle.\n- **Fail:** sump holds water — the drain path or pump is the suspect.",
    need: "Report: (a) was the filter blocked, (b) does water sit in the bottom after a cycle, (c) any error code on the display.",
  },
  {
    match: /fridge|refrigerator|freezer|ice\s*maker/i,
    device: "Refrigerator / freezer",
    hypothesis: "Airflow blockage (frost, overfilled), dirty condenser coil, or failing door seal",
    confidence: 50,
    hazard:
      "**Do not touch refrigerant lines or the sealed system** — that requires certification and is a legal restriction in most countries. Unplug before any cleaning near the compressor. **STOP** if you smell ammonia or see oily residue on the coils.",
    step: "Check three things in 10 minutes: (1) is the interior fan running with the door closed, (2) is the back/bottom coil matted with dust, (3) does a sheet of paper grip when you close the door on it.\n\n- **Fan silent:** evaporator fan or defrost fault.\n- **Coil matted:** clean it, wait 24 h.\n- **Paper slides out freely:** seal failure.",
    need: "Report: (a) fridge and freezer temperatures, (b) is the fan running, (c) is frost visible on the back wall of the freezer.",
  },
  {
    match: /microwave/i,
    device: "Microwave oven",
    hypothesis: "Failed door interlock switch, blown fuse, or dead magnetron",
    confidence: 40,
    hazard:
      "**STOP.** A microwave stores lethal high voltage in its capacitor even unplugged, and the magnetron circuit can kill. **Do not open the cabinet.** Only external checks are safe: plug, fuse in the plug, door alignment, control panel. Anything inside goes to a qualified technician.",
    step: "Safe external check only: confirm the socket works with another appliance, then look at whether the door sits flush and the latch clicks twice.\n\n- **No display at all:** likely fuse or supply — check the plug fuse if it has one.\n- **Display fine, no heat:** magnetron or HV circuit — professional only.\n- **Runs but hums loudly and doesn't heat:** professional only.",
    need: "Report: (a) is the display alive, (b) does the turntable spin, (c) model number from the back plate.",
  },
  {
    match: /toaster|kettle/i,
    device: "Small kitchen appliance (toaster / kettle)",
    hypothesis: "Broken element, failed switch/latch, or blown thermal fuse",
    confidence: 50,
    hazard:
      "**Unplug and let it cool fully** — elements and kettle bases stay hot. Never test a toaster with a fork or any metal object. **STOP** if the cord is damaged, the plug is scorched, or you see arcing marks.",
    step: "Inspect the cord and plug for heat damage, then check the mechanical latch: press the lever down with the unit unplugged.\n\n- **Latch won't hold:** mechanical/thermal trip, usually repairable.\n- **Latch holds, no heat:** element or switch — needs a multimeter.\n- **Scorched plug:** stop, replace the cord/plug professionally.",
    need: "Report: (a) does the lever latch, (b) any visible damage to the cord or plug, (c) model and age.",
  },
  {
    match: /vacuum|hoover/i,
    device: "Vacuum cleaner",
    hypothesis: "Blocked hose/filter, worn belt, or brush roll jammed with hair",
    confidence: 60,
    hazard:
      "**Unplug before touching the brush roll** — it can spin up and cut fingers. Battery vacuums: remove the battery pack. **STOP** if the battery is swollen, punctured or hot.",
    step: "Disconnect the hose at both ends and drop a coin through it. Then turn the brush roll by hand.\n\n- **Coin doesn't fall through:** blockage — clear it.\n- **Brush won't turn freely:** hair wrap or seized bearing.\n- **Both fine, weak suction:** filters or a cracked seal.",
    need: "Report: (a) is the hose clear, (b) does the brush spin freely, (c) is suction weak at the hose end too.",
  },
  {
    match: /laptop|computer|pc\b|desktop/i,
    device: "Computer",
    hypothesis: "Power delivery, thermal throttling, or storage/OS fault",
    confidence: 45,
    hazard:
      "**Unplug and remove the battery** before opening. Capacitors hold charge briefly after unplugging. **STOP** if you see a swollen battery, burn marks, or smell burning — that is a fire risk and a swollen battery must not be punctured.",
    step: "Try the cheapest split first: does it power on with the charger connected and the battery removed (if removable)? Then check whether it boots to BIOS.\n\n- **No power at all:** charger, DC jack, or board.\n- **Powers but no boot:** storage or RAM.\n- **Boots then shuts down under load:** thermals or battery.",
    need: "Report: (a) any lights when charging, (b) does it reach BIOS, (c) exact model, (d) what changed before it failed.",
  },
  {
    match: /dryer|tumble/i,
    device: "Tumble dryer",
    hypothesis: "Blocked lint path / vent, failed thermal fuse, or worn drum belt",
    confidence: 50,
    hazard:
      "**Lint plus heat is a genuine fire risk.** Unplug before opening. Clean the full lint path before running it again. **STOP** if the drum is hot but not turning, or you smell scorching — do not run it.",
    step: "With it unplugged, open the door and turn the drum by hand.\n\n- **Drum turns freely, no heat:** thermal fuse or element.\n- **Drum stiff or won't turn:** belt or roller.\n- **Drum turns, heats, but clothes stay wet:** airflow blockage — clean the vent run.",
    need: "Report: (a) does the drum turn by hand, (b) is there heat, (c) when was the vent last cleaned.",
  },
];

const FALLBACK: Omit<Rule, "match"> = {
  device: "Unidentified appliance",
  hypothesis: "Not enough information yet to rank causes",
  confidence: 15,
  hazard:
    "**Unplug it and stop using it** until we know more. **STOP immediately** if you smell burning, see scorch marks, smell gas, or the plug/socket is hot.",
  step: "Give me the basics before touching anything: what the item is, exactly what it does wrong, when it started, and whether anything changed beforehand (moved house, power cut, new noise, recent repair).",
  need: "Report: (a) device type and brand, (b) the symptom in your own words, (c) when it started, (d) a photo of the rating plate if you can reach it.",
};

export function demoReply(userText: string): string {
  const rule = RULES.find((r) => r.match.test(userText)) ?? FALLBACK;

  return `${BANNER}
## 🔍 Current Assessment
**Device:** ${rule.device}
**Symptom:** ${userText.trim().slice(0, 160) || "not yet described"}
**Leading hypothesis:** ${rule.hypothesis}
**Confidence:** ${rule.confidence}% — low, because this is a scripted demo, not a diagnosis.

## ⚠️ Safety Check
${rule.hazard}

## 🧪 Next Step
${rule.step}

## 📋 What I Need From You
${rule.need}

## 📚 Sources
Generic procedure for this device class — no model-specific manual found, because the model number is not yet known.`;
}
