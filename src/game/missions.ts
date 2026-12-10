import type {
  DecisionOutcome,
  FactionId,
  MissionDef,
  StoryBranchId,
} from './types';

export const FACTION_LABELS: Record<FactionId, string> = {
  thamel_dragons: 'Thamel Dragons',
  patan_artisans: 'Patan Artisans',
  bagmati_runners: 'Bagmati Runners',
};

export const STORY_BRANCH_LABELS: Record<StoryBranchId, string> = {
  bribe_accepted: 'Backroom Deal Struck',
  turf_war: 'Open Turf War',
  secret_alliance: 'Shadow Valley Pact',
  clean_escape: 'Ghost Extraction',
};

export const MISSIONS: MissionDef[] = [
  {
    id: 'thamel_spice_run',
    title: 'Thamel Midnight Tempo',
    district: 'thamel',
    faction: 'thamel_dragons',
    mode: 'solo',
    recommendedVehicle: 'autorickshaw',
    briefing:
      'Deliver sealed cardamom & neon contraband from Ratna Park through the Thamel Bazaar gate before patrol sweeps close the alley.',
    startX: 0,
    startZ: 0,
    targetX: -28,
    targetZ: -56,
    rewardCash: 4500,
    rewardRespect: 25,
    timeLimitSec: 95,
    dilemmaPrompt:
      'Thamel Dragons lieutenants stop your Auto Rickshaw at the bazaar gate demanding double cut while Valley Police sirens echo nearby.',
    tacticalOptions: [
      {
        id: 'pay_cut',
        label: 'Share 20% cut & promise steady bazaar runs',
        stance: 'diplomatic_bribe',
      },
      {
        id: 'bluff_boss',
        label: 'Bluff that Bagmati Runners already backed the convoy',
        stance: 'high_stakes_bluff',
      },
      {
        id: 'ram_gate',
        label: 'Rev the 3-wheeler through the side alley & outrun patrols',
        stance: 'aggressive_escape',
      },
    ],
  },
  {
    id: 'sajha_convoy_escort',
    title: 'Sajha Classic Bus Hijack',
    district: 'durbar_square',
    faction: 'patan_artisans',
    mode: 'solo',
    recommendedVehicle: 'classic_bus',
    briefing:
      'Commandeer the green Sajha Classic Bus and haul gilded temple relics across New Road to Durbar Square without tipping off Traffic Police.',
    startX: -4.4,
    startZ: -4,
    targetX: -56,
    targetZ: 28,
    rewardCash: 7200,
    rewardRespect: 40,
    timeLimitSec: 110,
    dilemmaPrompt:
      'Patan Artisans elders inspect the heavy bus cargo at Basantapur; rival scouts spot the crate markings.',
    tacticalOptions: [
      {
        id: 'forge_manifest',
        label: 'Show forged festival permit & slip patrol officer cash',
        stance: 'covert_bribe',
      },
      {
        id: 'alley_standoff',
        label: 'Block the narrow road with the bus & intimidate the scouts',
        stance: 'force_projection',
      },
      {
        id: 'split_loot',
        label: 'Offer Patan Artisans exclusive Durbar Square protection',
        stance: 'alliance_pact',
      },
    ],
  },
  {
    id: 'bagmati_syndicate_heist',
    title: 'Bagmati Syndicate Drop (Co-op)',
    district: 'bagmati_ghat',
    faction: 'bagmati_runners',
    mode: 'coop',
    recommendedVehicle: 'suv',
    briefing:
      'Coordinate across Kathmandu Valley: secure the Bagmati Ghat ledger and extract via Tripureshwor Ring with your co-op crew.',
    startX: 56,
    startZ: 0,
    targetX: 56,
    targetZ: 42,
    rewardCash: 11000,
    rewardRespect: 65,
    timeLimitSec: 130,
    dilemmaPrompt:
      'At Bagmati Stone Ghat, two rival syndicates arrive simultaneously to claim the encrypted valley ledger.',
    tacticalOptions: [
      {
        id: 'broker_truce',
        label: 'Broker a three-way Kathmandu Valley revenue pact',
        stance: 'secret_alliance',
      },
      {
        id: 'decoy_flare',
        label: 'Tip off Valley Police on rival plates and slip out clean',
        stance: 'clean_escape',
      },
      {
        id: 'seize_ledger',
        label: 'Take the ledger by force and declare Bagmati turf dominance',
        stance: 'turf_war',
      },
    ],
  },
  {
    id: 'tribhuvan_airlift',
    title: 'Tribhuvan Airport Airlift',
    district: 'airport',
    faction: 'bagmati_runners',
    mode: 'solo',
    recommendedVehicle: 'helicopter',
    briefing:
      'Board the Valley Helicopter or Mountain Plane at Tribhuvan Int’l Airport and airlift syndicate bullion across the Bagmati bridge before customs sweeps the tarmac.',
    startX: 25.5,
    startZ: -12.5,
    targetX: 98,
    targetZ: 12,
    rewardCash: 14500,
    rewardRespect: 85,
    timeLimitSec: 125,
    dilemmaPrompt:
      'Airport tarmac patrols block the Nepal Airlines hangar while your chopper turbines spin up on the Tribhuvan apron.',
    tacticalOptions: [
      {
        id: 'bribe_atc',
        label: 'Slip the ATC controller a manifest fee for silent radar clearance',
        stance: 'diplomatic_bribe',
      },
      {
        id: 'low_altitude_dash',
        label: 'Lift off at dusk below radar height & vanish over the Bagmati river',
        stance: 'clean_escape',
      },
      {
        id: 'force_apron',
        label: 'Intimidate tarmac security with armed runners and seize the tarmac',
        stance: 'turf_war',
      },
    ],
  },
];

export interface RawDecisionAnswers {
  risk_escalation?: {
    type: 'noul';
    noul: number;
    confidence: number;
  };
  story_branch?: {
    type: 'choice';
    choice: string;
    confidence: number;
    probabilities: Record<string, number>;
  };
  syndicate_respect?: {
    type: 'score';
    score: number;
    confidence: number;
    probabilities: Record<string, number>;
    legend: Record<string, string>;
  };
}

const VALID_BRANCHES: StoryBranchId[] = [
  'bribe_accepted',
  'turf_war',
  'secret_alliance',
  'clean_escape',
];

export function resolveDecisionAnswers(answers: RawDecisionAnswers): DecisionOutcome {
  if (
    !answers.risk_escalation ||
    answers.risk_escalation.type !== 'noul' ||
    !answers.story_branch ||
    answers.story_branch.type !== 'choice' ||
    !answers.syndicate_respect ||
    answers.syndicate_respect.type !== 'score'
  ) {
    throw new Error('Incomplete calibrated decision payload from gemini-decision-1');
  }

  const riskProb = answers.risk_escalation.noul;
  const riskConf = answers.risk_escalation.confidence;
  const triggered = riskProb >= 0.55;

  const rawBranch = answers.story_branch.choice as StoryBranchId;
  const branch: StoryBranchId = VALID_BRANCHES.includes(rawBranch)
    ? rawBranch
    : 'clean_escape';

  const scoreVal = answers.syndicate_respect.score;
  const normalized = Math.max(0, Math.min(1, scoreVal / 3));
  const topLevelEntry = Object.entries(answers.syndicate_respect.probabilities).sort(
    ([, a], [, b]) => b - a,
  )[0]?.[0];
  const topLabel =
    (topLevelEntry && answers.syndicate_respect.legend?.[topLevelEntry]) ||
    'Measured Syndicate Move';

  let spawnPoliceCount = triggered ? (riskProb > 0.78 ? 2 : 1) : 0;
  let spawnGangAmbush = branch === 'turf_war';
  if (branch === 'bribe_accepted') {
    spawnPoliceCount = 0;
  }

  const payoutMultiplier = Number((0.85 + normalized * 0.95).toFixed(2));
  const repDelta = Math.round(normalized * 30 - (triggered ? 5 : 0));
  const bonusCash = Math.round(normalized * 2500);

  const summaryMap: Record<StoryBranchId, string> = {
    bribe_accepted: 'Enforcers pocketed the offer and cleared the Kathmandu checkpoint.',
    turf_war: 'Rival lieutenants rejected the truce — armed patrol SUVs are converging.',
    secret_alliance: 'Whispered handshake sealed an underground valley corridor.',
    clean_escape: 'You slipped the dragnet before traffic cameras locked your plate.',
  };

  return {
    riskEscalation: {
      probability: riskProb,
      confidence: riskConf,
      triggered,
    },
    storyBranch: {
      branch,
      confidence: answers.story_branch.confidence,
      probabilities: answers.story_branch.probabilities,
    },
    syndicateRespect: {
      score: scoreVal,
      normalized,
      confidence: answers.syndicate_respect.confidence,
      topLabel,
    },
    summaryText: summaryMap[branch],
    payoutMultiplier,
    spawnPoliceCount,
    spawnGangAmbush,
    repDelta,
    bonusCash,
  };
}
