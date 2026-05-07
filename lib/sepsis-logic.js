// ============================================================
// NICE NG253 — Sepsis Assessment Logic (Adults ≥16, non-pregnant)
// Published: November 2025
// ============================================================

// ---- NEWS2 Scoring ----
export function calculateNEWS2(vitals) {
  const {
    respiratoryRate,
    spo2,
    supplementalO2,
    systolicBP,
    heartRate,
    consciousness, // 'A' = Alert, 'CVPU' = New confusion/Voice/Pain/Unresponsive
    temperature,
    chronicHypercapnia, // boolean
  } = vitals

  let score = 0
  const breakdown = {}

  // 1. Respiratory rate (breaths/min)
  const rr = Number(respiratoryRate)
  if (rr <= 8) { breakdown.rr = 3 }
  else if (rr >= 9 && rr <= 11) { breakdown.rr = 1 }
  else if (rr >= 12 && rr <= 20) { breakdown.rr = 0 }
  else if (rr >= 21 && rr <= 24) { breakdown.rr = 2 }
  else if (rr >= 25) { breakdown.rr = 3 }
  else { breakdown.rr = 0 }

  // 2. Oxygen saturation — Scale 1 (no chronic hypercapnia)
  const spo2Val = Number(spo2)
  if (!chronicHypercapnia) {
    if (spo2Val <= 91) { breakdown.spo2 = 3 }
    else if (spo2Val >= 92 && spo2Val <= 93) { breakdown.spo2 = 2 }
    else if (spo2Val >= 94 && spo2Val <= 95) { breakdown.spo2 = 1 }
    else { breakdown.spo2 = 0 }
  } else {
    // Scale 2 for hypercapnic
    if (spo2Val <= 83) { breakdown.spo2 = 3 }
    else if (spo2Val >= 84 && spo2Val <= 85) { breakdown.spo2 = 2 }
    else if (spo2Val >= 86 && spo2Val <= 87) { breakdown.spo2 = 1 }
    else if (spo2Val >= 88 && spo2Val <= 92) { breakdown.spo2 = 0 }
    else if (spo2Val >= 93 && spo2Val <= 94) { breakdown.spo2 = 1 }
    else if (spo2Val >= 95 && spo2Val <= 96) { breakdown.spo2 = 2 }
    else { breakdown.spo2 = 3 }
  }

  // 3. Air or supplemental O2
  breakdown.o2 = supplementalO2 ? 2 : 0

  // 4. Systolic BP (mmHg)
  const sbp = Number(systolicBP)
  if (sbp <= 90) { breakdown.sbp = 3 }
  else if (sbp >= 91 && sbp <= 100) { breakdown.sbp = 2 }
  else if (sbp >= 101 && sbp <= 110) { breakdown.sbp = 1 }
  else if (sbp >= 111 && sbp <= 219) { breakdown.sbp = 0 }
  else { breakdown.sbp = 3 }

  // 5. Pulse rate (bpm)
  const hr = Number(heartRate)
  if (hr <= 40) { breakdown.hr = 3 }
  else if (hr >= 41 && hr <= 50) { breakdown.hr = 1 }
  else if (hr >= 51 && hr <= 90) { breakdown.hr = 0 }
  else if (hr >= 91 && hr <= 110) { breakdown.hr = 1 }
  else if (hr >= 111 && hr <= 130) { breakdown.hr = 2 }
  else { breakdown.hr = 3 }

  // 6. Consciousness (ACVPU)
  // A=0, C/V/P/U = 3
  breakdown.consciousness = consciousness === 'A' ? 0 : 3

  // 7. Temperature (°C)
  const temp = Number(temperature)
  if (temp <= 35.0) { breakdown.temp = 3 }
  else if (temp >= 35.1 && temp <= 36.0) { breakdown.temp = 1 }
  else if (temp >= 36.1 && temp <= 38.0) { breakdown.temp = 0 }
  else if (temp >= 38.1 && temp <= 39.0) { breakdown.temp = 1 }
  else { breakdown.temp = 2 }

  // Total
  score = Object.values(breakdown).reduce((a, b) => a + b, 0)

  // Single parameter with 3 points flag
  const singleParam3 = Object.entries(breakdown).filter(([, v]) => v === 3)

  return { score, breakdown, singleParam3 }
}

// ---- Acute Setting Risk Stratification (1.6.1–1.6.4) ----
export function getAcuteRisk(news2Result, clinicalFlags) {
  const { score, singleParam3 } = news2Result
  const { mottledAshen, purpuricRash, cyanosis, deteriorating } = clinicalFlags || {}

  const hasClinicalConcern = mottledAshen || purpuricRash || cyanosis || deteriorating

  let riskLevel
  let riskReason = []

  if (score >= 7) {
    riskLevel = 'HIGH'
    riskReason.push(`NEWS2 score ${score} (≥7)`)
  } else if (score >= 5) {
    riskLevel = 'MODERATE'
    riskReason.push(`NEWS2 score ${score} (5–6)`)
    // Check single param 3 points — may upgrade to HIGH (1.8.18)
    if (singleParam3.length > 0) {
      riskReason.push('Single parameter contributing 3 points — consider upgrading to HIGH')
    }
  } else if (score >= 1) {
    riskLevel = 'LOW'
    riskReason.push(`NEWS2 score ${score} (1–4)`)
    // Single param 3 — may upgrade to MODERATE or HIGH (1.8.24)
    if (singleParam3.length > 0) {
      riskReason.push('Single parameter contributing 3 points — consider upgrading to MODERATE or HIGH')
    }
  } else {
    riskLevel = 'VERY_LOW'
    riskReason.push('NEWS2 score 0')
  }

  // Clinical concern can upgrade (1.6.3–1.6.4)
  if (hasClinicalConcern) {
    riskReason.push('Clinical concern present — consider higher risk category')
    if (riskLevel === 'VERY_LOW') riskLevel = 'LOW'
    else if (riskLevel === 'LOW') riskLevel = 'MODERATE'
    else if (riskLevel === 'MODERATE') riskLevel = 'HIGH'
  }

  return { riskLevel, riskReason }
}

// ---- Community Risk Stratification (Table 1 — 1.5.1–1.5.3) ----
export const HIGH_RISK_CRITERIA = {
  alteredMentalState: {
    label: 'Objective evidence of new altered mental state',
    category: 'History',
    icon: '🧠',
  },
  respiratoryRate25: {
    label: 'Respiratory rate ≥25 breaths/min',
    category: 'Respiratory',
    icon: '🫁',
  },
  newO2Need: {
    label: 'New need for O₂ (≥40% FiO₂) to maintain SpO₂ >92% (or >88% in chronic hypercapnia)',
    category: 'Respiratory',
    icon: '🫁',
  },
  sbpLE90: {
    label: 'Systolic BP ≤90 mmHg or >40 mmHg below normal',
    category: 'Blood Pressure',
    icon: '💉',
  },
  heartRateGT130: {
    label: 'Heart rate >130 bpm',
    category: 'Circulation',
    icon: '❤️',
  },
  noUrineIn18h: {
    label: 'Not passed urine in previous 18 hours (or <0.5 ml/kg/hr if catheterised)',
    category: 'Hydration',
    icon: '🫙',
  },
  mottledAshen: {
    label: 'Mottled or ashen appearance',
    category: 'Skin',
    icon: '🔍',
  },
  cyanosis: {
    label: 'Cyanosis of skin, lips or tongue',
    category: 'Skin',
    icon: '🔵',
  },
  purpuricRash: {
    label: 'Non-blanching petechial or purpuric rash',
    category: 'Skin',
    icon: '🔴',
  },
}

export const MODERATE_HIGH_RISK_CRITERIA = {
  newAlteredBehaviour: {
    label: 'History of new altered behaviour/mental state (from patient/family)',
    category: 'History',
    icon: '🧠',
  },
  functionalDeterioration: {
    label: 'Acute deterioration of functional ability',
    category: 'History',
    icon: '⚠️',
  },
  impairedImmune: {
    label: 'Impaired immune system (illness or drugs including oral steroids)',
    category: 'History',
    icon: '💊',
  },
  recentTraumaSurgery: {
    label: 'Trauma, surgery or invasive procedure in last 6 weeks',
    category: 'History',
    icon: '🏥',
  },
  rr21to24: {
    label: 'Respiratory rate 21–24 breaths/min',
    category: 'Respiratory',
    icon: '🫁',
  },
  sbp91to100: {
    label: 'Systolic BP 91–100 mmHg',
    category: 'Blood Pressure',
    icon: '💉',
  },
  hr91to130: {
    label: 'Heart rate 91–130 bpm (or new-onset arrhythmia)',
    category: 'Circulation',
    icon: '❤️',
  },
  noUrineIn12to18h: {
    label: 'Not passed urine in past 12–18 hours (or 0.5–1 ml/kg/hr if catheterised)',
    category: 'Hydration',
    icon: '🫙',
  },
  tempLT36: {
    label: 'Tympanic temperature <36°C',
    category: 'Temperature',
    icon: '🌡️',
  },
  woundSigns: {
    label: 'Signs of potential infection (redness, swelling, discharge at wound/surgical site)',
    category: 'Skin',
    icon: '🔍',
  },
}

export function getCommunityRisk(highRiskChecked, moderateHighChecked) {
  const highCount = Object.values(highRiskChecked).filter(Boolean).length
  const modCount = Object.values(moderateHighChecked).filter(Boolean).length

  if (highCount > 0) {
    return {
      riskLevel: 'HIGH',
      highCount,
      modCount,
      riskReason: [`${highCount} high-risk criterion/criteria met`],
    }
  } else if (modCount > 0) {
    return {
      riskLevel: 'MODERATE',
      highCount,
      modCount,
      riskReason: [`${modCount} moderate-to-high risk criterion/criteria met`],
    }
  } else {
    return {
      riskLevel: 'LOW',
      highCount,
      modCount,
      riskReason: ['No high or moderate-to-high risk criteria met'],
    }
  }
}

// ---- Management Recommendations ----
export function getManagementPlan(setting, riskLevel, extras = {}) {
  const { singleParam3, lactateHigh, aki, newsScore } = extras

  if (setting === 'COMMUNITY') {
    switch (riskLevel) {
      case 'HIGH':
        return {
          urgency: 'EMERGENCY',
          color: 'red',
          headline: 'Emergency Transfer Required',
          actions: [
            { priority: 'IMMEDIATE', text: 'Call 999 ambulance — emergency medical care needed', ref: '1.7.1' },
            { priority: 'IMMEDIATE', text: 'Pre-alert secondary care (via GP or ambulance service)', ref: '1.7.2' },
            { priority: 'HIGH', text: 'If remote/rural and transfer + handover >1 hour: consider pre-hospital IV antibiotics', ref: '1.7.7' },
            { priority: 'HIGH', text: 'Ensure facilities for resuscitation available at receiving unit (ED or Medical Admissions)', ref: '1.7.1' },
          ],
          monitoring: 'Continuous monitoring during transfer',
          antibiotics: 'Consider pre-hospital antibiotics if transfer + handover >1 hour (rural settings)',
          note: 'Emergency care = resuscitation-capable facility (ED or Medical Admissions Unit)',
        }
      case 'MODERATE':
        return {
          urgency: 'URGENT',
          color: 'amber',
          headline: 'Urgent Assessment — Possible Hospital Referral',
          actions: [
            { priority: 'HIGH', text: 'Seek definitive diagnosis — assess whether condition can be safely managed outside hospital', ref: '1.7.9' },
            { priority: 'HIGH', text: 'If definitive diagnosis not reached or cannot be managed safely in community: refer urgently for emergency care', ref: '1.7.9' },
            { priority: 'MEDIUM', text: 'Provide safety-netting information about symptoms to monitor and how to access urgent care', ref: '1.7.10' },
          ],
          monitoring: 'Regular reassessment; lower threshold for hospital referral',
          antibiotics: 'As per definitive diagnosis and local antimicrobial guidelines',
          note: 'Use clinical judgement — if uncertain, refer to hospital',
        }
      case 'LOW':
        return {
          urgency: 'ROUTINE',
          color: 'green',
          headline: 'Low Risk — Safety-Net and Monitor',
          actions: [
            { priority: 'MEDIUM', text: 'Provide verbal and written information on symptoms to monitor', ref: '1.7.10' },
            { priority: 'MEDIUM', text: 'Advise on how to access urgent medical care if concerned', ref: '1.7.10' },
            { priority: 'LOW', text: 'Review if no improvement or new symptoms develop', ref: '1.7.10' },
          ],
          monitoring: 'Patient/carer self-monitoring with clear return precautions',
          antibiotics: 'Only if clear source identified per local guidelines',
          note: 'Ensure patient/carer understands worsening signs and knows how to get help urgently',
        }
      default:
        return {}
    }
  }

  // ACUTE HOSPITAL SETTING
  switch (riskLevel) {
    case 'HIGH':
      return {
        urgency: 'EMERGENCY',
        color: 'red',
        headline: 'HIGH RISK — Immediate Action Bundle',
        timeTarget: 'All actions within 1 hour of NEWS2 calculation',
        actions: [
          { priority: 'IMMEDIATE', text: 'Clinician with core competencies in acutely ill patients (FY2+) to urgently assess; consider alternative diagnoses', ref: '1.8.2' },
          { priority: 'IMMEDIATE', text: 'Broad-spectrum IV antibiotic(s) within 1 hour of NEWS2 score (if not given already for this episode)', ref: '1.8.3' },
          { priority: 'IMMEDIATE', text: 'IV fluid bolus 250 ml isotonic crystalloid (Hartmann\'s or 0.9% NaCl) — ideally over 10–15 min; repeat up to 1000 ml total PRN', ref: '1.8.4–1.8.8' },
          { priority: 'IMMEDIATE', text: 'Refer to Senior Clinical Decision Maker (ST3+ or equivalent) as soon as possible', ref: '1.8.2' },
          { priority: 'HIGH', text: 'Use clinical judgement to decide whether consultant discussion is needed', ref: '1.8.2' },
          { priority: 'HIGH', text: 'If not responding within 1 hour of any intervention: Senior CDM attend in person + refer/discuss Critical Care + inform Responsible Consultant', ref: '1.8.15' },
          { priority: 'HIGH', text: 'Discuss vasopressors with Critical Care team if not responding to fluid resuscitation', ref: '1.8.11' },
        ],
        bloods: [
          'Blood gas (incl. glucose & lactate)',
          'Blood culture',
          'FBC',
          'CRP',
          'U&E',
          'Creatinine',
          'LFTs',
          'Clotting screen',
        ],
        monitoring: 'NEWS2 every 30 minutes',
        antibiotics: 'Broad-spectrum IV immediately (within 1 hour). Narrow once source/sensitivities known (1.9.1)',
        oxygen: 'Target SpO₂ 94–98% (88–92% if chronic hypercapnic respiratory failure) [1.10.1]',
        note: singleParam3?.length > 0 ? '⚠️ Single parameter contributing 3 points — clinical judgement required on risk level' : '',
      }

    case 'MODERATE':
      const upgradeForHypoperfusion = lactateHigh || aki
      if (upgradeForHypoperfusion) {
        return {
          urgency: 'EMERGENCY',
          color: 'orange',
          headline: 'MODERATE RISK + Hypoperfusion → Treat as HIGH RISK',
          timeTarget: 'Manage as high risk — see HIGH RISK plan',
          actions: [
            { priority: 'IMMEDIATE', text: 'Evidence of hypoperfusion (lactate >2 mmol/L or AKI) — treat as HIGH RISK', ref: '1.8.20' },
          ],
          bloods: ['As per HIGH risk (lactate, blood gas, FBC, CRP, U&E, Cr, LFTs, clotting)'],
          monitoring: 'NEWS2 every 30 minutes (escalated to high risk)',
          antibiotics: 'Broad-spectrum IV within 1 hour (manage as high risk)',
          oxygen: 'Target SpO₂ 94–98%',
          note: 'Lactate >2 mmol/L or AKI — per 1.8.20, manage as high risk',
        }
      }
      return {
        urgency: 'URGENT',
        color: 'amber',
        headline: 'MODERATE RISK — 1-Hour Review & Targeted Management',
        timeTarget: 'Clinician review within 1 hour of NEWS2 calculation',
        actions: [
          { priority: 'HIGH', text: 'FY2+ clinician to review condition & venous lactate within 1 hour', ref: '1.8.16' },
          { priority: 'HIGH', text: 'Consider deferring broad-spectrum IV antibiotics up to 3 hours — use time to gather information for specific diagnosis', ref: '1.8.17' },
          { priority: 'HIGH', text: 'Once decision made to give antibiotics, do NOT delay administration further', ref: '1.8.17' },
          { priority: 'MEDIUM', text: 'Discuss with Senior Clinical Decision Maker', ref: '1.8.17' },
          { priority: 'MEDIUM', text: 'Consider IV fluids if hypoperfusion present or clinically indicated (1.8.21)', ref: '1.8.21' },
          { priority: 'MEDIUM', text: 'If no improvement or deterioration: escalate to FY2+ clinician', ref: '1.8.19' },
          singleParam3?.length > 0 && { priority: 'HIGH', text: '⚠️ Single parameter contributing 3 pts — if due to current infection, manage as HIGH risk (1.8.18)', ref: '1.8.18' },
        ].filter(Boolean),
        bloods: [
          'Blood gas (incl. glucose & lactate)',
          'Blood culture',
          'FBC',
          'CRP',
          'U&E',
          'Creatinine',
          'LFTs',
          'Clotting screen',
        ],
        monitoring: 'NEWS2 every 1 hour',
        antibiotics: 'Defer up to 3 hours for diagnostic workup; broad-spectrum IV once decision made',
        oxygen: 'Target SpO₂ 94–98%',
        note: '',
      }

    case 'LOW':
      return {
        urgency: 'SEMI-URGENT',
        color: 'blue',
        headline: 'LOW RISK — Review Within 1 Hour',
        timeTarget: 'Registered health practitioner review within 1 hour',
        actions: [
          { priority: 'MEDIUM', text: 'Registered health practitioner review within 1 hour', ref: '1.8.22' },
          { priority: 'MEDIUM', text: 'Perform blood tests if clinically indicated', ref: '1.8.22' },
          { priority: 'MEDIUM', text: 'FY2+ clinician: consider deferring broad-spectrum IV antibiotics up to 6 hours — use time for specific diagnosis', ref: '1.8.23' },
          { priority: 'MEDIUM', text: 'Once decision made to give antibiotics, do NOT delay further', ref: '1.8.23' },
          { priority: 'LOW', text: 'If deterioration or no improvement: escalate to FY2+ clinician', ref: '1.8.25' },
          singleParam3?.length > 0 && { priority: 'MEDIUM', text: '⚠️ Single parameter contributing 3 pts — if due to current infection, manage as MODERATE or HIGH risk (1.8.24)', ref: '1.8.24' },
        ].filter(Boolean),
        bloods: 'Only if clinically indicated',
        monitoring: 'NEWS2 every 4–6 hours',
        antibiotics: 'Defer up to 6 hours for diagnostic workup; broad-spectrum IV once decision made',
        oxygen: 'Per clinical need; target SpO₂ 94–98%',
        note: '',
      }

    case 'VERY_LOW':
      return {
        urgency: 'ROUTINE',
        color: 'green',
        headline: 'VERY LOW RISK — Monitor & Manage',
        timeTarget: 'Routine management with NEWS2 monitoring',
        actions: [
          { priority: 'MEDIUM', text: 'Arrange registered health practitioner review', ref: '1.8.26' },
          { priority: 'MEDIUM', text: 'Use clinical judgement to manage condition and escalate if appropriate', ref: '1.8.26' },
          { priority: 'LOW', text: 'Recalculate NEWS2 per local protocol (routine observations)', ref: '1.8.26' },
        ],
        bloods: 'As clinically indicated',
        monitoring: 'Per local protocol (standard observations)',
        antibiotics: 'Only if clear indication — per local antimicrobial guidance',
        oxygen: 'Per clinical need',
        note: 'NEWS2 score 0 does NOT mean no risk — continue monitoring for changes',
      }

    default:
      return {}
  }
}

// ---- NEWS2 Parameter Labels (for display) ----
export const NEWS2_PARAM_LABELS = {
  rr: 'Respiratory Rate',
  spo2: 'SpO₂',
  o2: 'Supplemental O₂',
  sbp: 'Systolic BP',
  hr: 'Heart Rate',
  consciousness: 'Consciousness (ACVPU)',
  temp: 'Temperature',
}

// ---- Vulnerability risk factors (1.2.1) ----
export const VULNERABILITY_FACTORS = [
  { id: 'age75', label: 'Age ≥75 years', group: 'Age' },
  { id: 'ethnicMinority', label: 'Ethnic minority background', group: 'Ethnicity', note: 'Also: pulse oximetry may overestimate SpO₂ in dark skin' },
  { id: 'frailty', label: 'Frailty', group: 'Clinical' },
  { id: 'multimorbidity', label: 'Multimorbidities or severe chronic conditions', group: 'Clinical' },
  { id: 'impairedImmune', label: 'Impaired immune function (illness or medical treatment)', group: 'Clinical' },
  { id: 'recentSurgery', label: 'Surgery or invasive procedure in past 6 weeks', group: 'Clinical' },
  { id: 'catheter', label: 'Indwelling catheters', group: 'Clinical' },
  { id: 'repeatedAntibiotics', label: 'Repeated antibiotic use', group: 'Clinical' },
  { id: 'skinBreach', label: 'Breach of skin integrity (cuts, burns, skin infections)', group: 'Clinical' },
  { id: 'learningDisability', label: 'Learning disabilities', group: 'Communication' },
  { id: 'cognitiveImpairment', label: 'Cognitive impairment / dementia', group: 'Communication' },
  { id: 'needsInterpreter', label: 'Requires interpreter / limited English', group: 'Communication' },
  { id: 'substanceMisuse', label: 'Drugs or alcohol misuse', group: 'Social' },
  { id: 'homelessness', label: 'Homelessness', group: 'Social' },
  { id: 'deprivedArea', label: 'Living in deprived area', group: 'Social' },
  { id: 'anticancerTreatment', label: 'Systemic anticancer treatment within past 30 days → Suspect NEUTROPENIC SEPSIS', group: 'Special', special: 'neutropenic' },
  { id: 'immunosuppressant', label: 'Immunosuppressant treatment (non-cancer) — assess for neutropenic sepsis per clinical judgement', group: 'Special', special: 'neutropenic' },
]

// NEWS2 monitoring frequency
export const NEWS2_FREQUENCY = {
  HIGH: 'Every 30 minutes',
  MODERATE: 'Every 1 hour',
  LOW: 'Every 4–6 hours',
  VERY_LOW: 'Per local protocol (standard observations)',
}

export const RISK_COLORS = {
  HIGH: { bg: 'bg-red-500/10', border: 'border-red-500/30', text: 'text-red-400', badge: 'bg-red-500' },
  MODERATE: { bg: 'bg-amber-500/10', border: 'border-amber-500/30', text: 'text-amber-400', badge: 'bg-amber-500' },
  LOW: { bg: 'bg-blue-500/10', border: 'border-blue-500/30', text: 'text-blue-400', badge: 'bg-blue-500' },
  VERY_LOW: { bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', text: 'text-emerald-400', badge: 'bg-emerald-500' },
  EMERGENCY: { bg: 'bg-red-500/10', border: 'border-red-500/30', text: 'text-red-400', badge: 'bg-red-500' },
}
