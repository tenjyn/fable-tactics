import {createBattle} from './martial-engine.mjs';
export const ADVANCED_MARTIAL=[
  {
    "id": "advanced:fighter/weaponmaster",
    "base": "Fighter",
    "name": "Weaponmaster",
    "identity": "A practiced combatant who adapts to different weapons and exploits enemy defenses.",
    "skills": [
      "Weapon Stance",
      "Power Strike",
      "Disarm"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:fighter",
      "masteryEvidence": "Demonstrate multiple weapon techniques",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:fighter/gladiator",
    "base": "Fighter",
    "name": "Gladiator",
    "identity": "A showy arena combatant who thrives under pressure and turns momentum into advantage.",
    "skills": [
      "Power Strike",
      "Showboat",
      "Counter"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:fighter",
      "masteryEvidence": "Maintain offensive momentum",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:fighter/blademaster",
    "base": "Fighter",
    "name": "Blademaster",
    "identity": "A disciplined sword expert who balances offense, defense, and precise counterattacks.",
    "skills": [
      "Parry",
      "Power Strike",
      "Discipline Stance"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:fighter",
      "masteryEvidence": "Use precise counters",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:warden/ironwall",
    "base": "Warden",
    "name": "Ironwall",
    "identity": "A heavy defender who holds a position and makes it difficult for enemies to advance.",
    "skills": [
      "Fortify",
      "Shield Wall",
      "Zone Control"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:warden",
      "masteryEvidence": "Hold territory under pressure",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:warden/battle-shepherd",
    "base": "Warden",
    "name": "Battle Shepherd",
    "identity": "A protector who directs allies into safer positions and keeps a team fighting together.",
    "skills": [
      "Formation Guard",
      "Swap Places",
      "Shield Slam"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:warden",
      "masteryEvidence": "Guide allies to safety",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:warden/gravemarcher",
    "base": "Warden",
    "name": "Gravemarcher",
    "identity": "An imposing area-denial defender who slows advances and punishes enemies that cross its line.",
    "skills": [
      "Zone Control",
      "Shield Slam",
      "Pinning Shot"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:warden",
      "masteryEvidence": "Punish hostile movement",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:knight/crusader",
    "base": "Knight",
    "name": "Crusader",
    "identity": "A holy or oath-driven warrior who combines disciplined melee combat with protective conviction.",
    "skills": [
      "Shield Wall",
      "Power Strike",
      "Resolve"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:knight",
      "masteryEvidence": "Protect allies with oath-driven defense",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:knight/sentinel",
    "base": "Knight",
    "name": "Sentinel",
    "identity": "A vigilant guardian who intercepts threats and punishes enemies that approach protected allies.",
    "skills": [
      "Intercept",
      "Parry",
      "Taunt"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:knight",
      "masteryEvidence": "Intercept threats to allies",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:knight/bulwark",
    "base": "Knight",
    "name": "Bulwark",
    "identity": "A defensive specialist who absorbs pressure and makes difficult ground nearly impossible to take.",
    "skills": [
      "Shield Wall",
      "Fortify",
      "Taunt"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:knight",
      "masteryEvidence": "Hold contested positions",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:scout/skirmisher",
    "base": "Scout",
    "name": "Skirmisher",
    "identity": "A hit-and-run fighter who uses speed and positioning to avoid being pinned down.",
    "skills": [
      "Slipstream Step",
      "Ambush",
      "Pinning Shot"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:scout",
      "masteryEvidence": "Reposition after attacks",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:scout/tracker",
    "base": "Scout",
    "name": "Tracker",
    "identity": "A pursuit expert who follows trails and identifies enemy movement or weaknesses.",
    "skills": [
      "Ambush",
      "Snipe",
      "Camouflage"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:scout",
      "masteryEvidence": "Track or identify enemy threats",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:scout/pathfinder",
    "base": "Scout",
    "name": "Pathfinder",
    "identity": "An exploration expert who opens safe routes and helps allies navigate hostile ground.",
    "skills": [
      "Slipstream Step",
      "Swap Places",
      "Formation Guard"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:scout",
      "masteryEvidence": "Guide allies through difficult terrain",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:monk/fist-sage",
    "base": "Monk",
    "name": "Fist Sage",
    "identity": "A thoughtful hand-to-hand master who turns calm precision into powerful techniques.",
    "skills": [
      "Chi Strike",
      "Counterstrike",
      "Resolve"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:monk",
      "masteryEvidence": "Use focused unarmed techniques",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:monk/ironwalker",
    "base": "Monk",
    "name": "Ironwalker",
    "identity": "A steadfast martial artist who advances through danger and withstands punishing attacks.",
    "skills": [
      "Counterstrike",
      "Fortify",
      "Chi Strike"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:monk",
      "masteryEvidence": "Survive pressure while advancing",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:monk/windstepper",
    "base": "Monk",
    "name": "Windstepper",
    "identity": "An agile martial artist who uses rapid movement to evade attacks and strike from unexpected angles.",
    "skills": [
      "Slipstream Step",
      "Chi Strike",
      "Palm of Flame"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:monk",
      "masteryEvidence": "Use mobile evasive techniques",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:samurai/kensai",
    "base": "Samurai",
    "name": "Kensai",
    "identity": "Single-target precision and weapon discipline",
    "skills": [
      "Iaido Strike",
      "Discipline Stance",
      "Parry"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:samurai",
      "masteryEvidence": "Iaido timing and stance mastery",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:samurai/ronin",
    "base": "Samurai",
    "name": "Ronin",
    "identity": "Independent dueling and adaptive survival",
    "skills": [
      "Iaido Strike",
      "Slipstream Step",
      "Counter"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:samurai",
      "masteryEvidence": "Win isolated engagements using repositioning",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:samurai/sword-saint",
    "base": "Samurai",
    "name": "Sword Saint",
    "identity": "Composure and protective counterplay",
    "skills": [
      "Resolve",
      "Intercept",
      "Parry"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:samurai",
      "masteryEvidence": "Demonstrate Resolve and defensive stance use",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:rogue/assassin",
    "base": "Rogue",
    "name": "Assassin",
    "identity": "A covert killer who plans decisive strikes against isolated or high-value targets.",
    "skills": [
      "Backstab",
      "Camouflage",
      "Ambush"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:rogue",
      "masteryEvidence": "Exploit isolated targets",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:rogue/trickster",
    "base": "Rogue",
    "name": "Trickster",
    "identity": "A cunning infiltrator who confuses opponents with feints, illusions, and dirty tricks.",
    "skills": [
      "Camouflage",
      "Disarm",
      "Swap Places"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:rogue",
      "masteryEvidence": "Use feints and misdirection",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:rogue/saboteur",
    "base": "Rogue",
    "name": "Saboteur",
    "identity": "A disruption expert who disables equipment, lays traps, and undermines enemy plans.",
    "skills": [
      "Disarm",
      "Poisoned Dagger",
      "Pinning Shot"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:rogue",
      "masteryEvidence": "Disrupt enemy plans through infiltration",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:ninja/shadowguard",
    "base": "Ninja",
    "name": "Shadowguard",
    "identity": "Protective infiltration and interception",
    "skills": [
      "Swap Places",
      "Intercept",
      "Silent Guard"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:ninja",
      "masteryEvidence": "Use stealth to protect or reposition allies",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:ninja/shinobi",
    "base": "Ninja",
    "name": "Shinobi",
    "identity": "Covert mobility and targeted execution",
    "skills": [
      "Smoke Vanish",
      "Shadowstep",
      "Backstab"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:ninja",
      "masteryEvidence": "Demonstrate Smoke Vanish and Shadowstep",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:ninja/shuriken-adept",
    "base": "Ninja",
    "name": "Shuriken Adept",
    "identity": "Thrown weapons and ranged disruption",
    "skills": [
      "Kunai Throw",
      "Pinning Shot",
      "Smoke Vanish"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:ninja",
      "masteryEvidence": "Use Kunai Throw and controlled repositioning",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:archer/sharpshooter",
    "base": "Archer",
    "name": "Sharpshooter",
    "identity": "A precision marksman who prioritizes accurate, high-impact shots against key targets.",
    "skills": [
      "Snipe",
      "Pinning Shot",
      "Quickdraw"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:archer",
      "masteryEvidence": "Hit priority targets at range",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:archer/hawkeye",
    "base": "Archer",
    "name": "Hawkeye",
    "identity": "A perceptive archer who excels at spotting threats and controlling long sightlines.",
    "skills": [
      "Snipe",
      "Camouflage",
      "Ambush"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:archer",
      "masteryEvidence": "Maintain sightline control",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:archer/volleymaster",
    "base": "Archer",
    "name": "Volleymaster",
    "identity": "A battlefield archer who specializes in suppressing groups with coordinated volleys.",
    "skills": [
      "Volley",
      "Pinning Shot",
      "Trick Shot"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:archer",
      "masteryEvidence": "Suppress multiple enemies",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:gunslinger/deadeye",
    "base": "Gunslinger",
    "name": "Deadeye",
    "identity": "Deliberate precision against priority targets",
    "skills": [
      "Snipe",
      "Quickdraw",
      "Trick Shot"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:gunslinger",
      "masteryEvidence": "Demonstrate aimed single-target attacks",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:gunslinger/duelist",
    "base": "Gunslinger",
    "name": "Duelist",
    "identity": "Quickdraw and reactive midrange pressure",
    "skills": [
      "Quickdraw",
      "Parry-Riposte",
      "Disarm"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:gunslinger",
      "masteryEvidence": "Demonstrate Quickdraw and close-range positioning",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:gunslinger/trickshooter",
    "base": "Gunslinger",
    "name": "Trickshooter",
    "identity": "Ricochet geometry and secondary targets",
    "skills": [
      "Trick Shot",
      "Ricochet",
      "Pinning Shot"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:gunslinger",
      "masteryEvidence": "Demonstrate Trick Shot and Ricochet",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:pirate/privateer",
    "base": "Pirate",
    "name": "Privateer",
    "identity": "Boarding and organized raiding",
    "skills": [
      "Boarding Action",
      "Morale Breaker",
      "Formation Guard"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:pirate",
      "masteryEvidence": "Demonstrate disruptive boarding tactics",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:pirate/swashbuckler",
    "base": "Pirate",
    "name": "Swashbuckler",
    "identity": "Mobile dueling and morale disruption",
    "skills": [
      "Parry-Riposte",
      "Showboat",
      "Disarm"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:pirate",
      "masteryEvidence": "Demonstrate Disarm and evasive engagement",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  },
  {
    "id": "advanced:pirate/corsair",
    "base": "Pirate",
    "name": "Corsair",
    "identity": "Aggressive line attacks and plunder objectives",
    "skills": [
      "Broadside",
      "Rally or Rum",
      "Charge"
    ],
    "prerequisites": {
      "minLevel": 5,
      "parentId": "class:pirate",
      "masteryEvidence": "Demonstrate Broadside and rallying allies",
      "threshold": null,
      "status": "approved-evidence-threshold-deferred"
    }
  }
];
export function advancedData(data){return {...data,CLASS_DATABASE:[...data.CLASS_DATABASE,...ADVANCED_MARTIAL.map(p=>{const b=data.CLASS_DATABASE.find(x=>x.name===p.base);if(!b)throw Error('Missing base '+p.base);return {...b,name:p.id,startingSkills:[...p.skills]};})],computeDerivedStats(c){const p=ADVANCED_MARTIAL.find(x=>x.id===c.name);return data.computeDerivedStats(p?data.CLASS_DATABASE.find(x=>x.name===p.base):c);}};}
export function advancedBattle(setup,data){if(setup.mode==='campaign')throw Error('Advanced playtest is skirmish only');return createBattle(setup,advancedData(data));}
