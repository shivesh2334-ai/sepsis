'use client'

import { useState, useCallback } from 'react'
import {
  calculateNEWS2,
  getAcuteRisk,
  getCommunityRisk,
  getManagementPlan,
  HIGH_RISK_CRITERIA,
  MODERATE_HIGH_RISK_CRITERIA,
  VULNERABILITY_FACTORS,
  NEWS2_PARAM_LABELS,
  NEWS2_FREQUENCY,
  RISK_COLORS,
} from '../lib/sepsis-logic'

// ── Utility ──────────────────────────────────────────────────
const STEPS = {
  LANDING: 0,
  SETTING: 1,
  SUSPICION: 2,
  VULNERABILITY: 3,
  COMMUNITY_CRITERIA: 4,
  ACUTE_VITALS: 5,
  ACUTE_NEWS2_CLINICAL: 6,
  RESULT: 7,
}

const STEP_LABELS = [
  'Setting',
  'Suspicion',
  'Risk Factors',
  'Assessment',
  'Result',
]

// ── Component: Step Header ────────────────────────────────────
function StepHeader({ step, label, total }) {
  const pct = Math.round(((step - 1) / (total - 1)) * 100)
  return (
    <div className="mb-8">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium tracking-widest uppercase text-slate-400">
          Step {step} of {total}
        </span>
        <span className="text-xs text-slate-500">{pct}% complete</span>
      </div>
      <div className="h-1 w-full bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct}%`, background: 'linear-gradient(90deg, #3b82f6, #8b5cf6)' }}
        />
      </div>
      <p className="mt-3 text-sm font-medium text-slate-300">{label}</p>
    </div>
  )
}

// ── Component: Option Card ────────────────────────────────────
function OptionCard({ selected, onClick, icon, title, subtitle, accent }) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left p-5 rounded-xl border transition-all duration-200 card-hover ${
        selected
          ? 'bg-blue-600/10 border-blue-500/50 shadow-lg shadow-blue-500/5'
          : 'bg-slate-800/50 border-slate-700/50 hover:border-slate-500/50'
      }`}
    >
      <div className="flex items-start gap-4">
        <span className="text-2xl mt-0.5">{icon}</span>
        <div>
          <p className={`font-semibold ${selected ? 'text-blue-300' : 'text-slate-200'}`}>{title}</p>
          {subtitle && <p className="text-sm text-slate-400 mt-0.5">{subtitle}</p>}
        </div>
        {selected && (
          <span className="ml-auto text-blue-400 text-lg">✓</span>
        )}
      </div>
    </button>
  )
}

// ── Component: Checkbox Item ──────────────────────────────────
function CheckItem({ id, label, note, checked, onChange }) {
  return (
    <label
      htmlFor={id}
      className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-all duration-150 card-hover ${
        checked
          ? 'bg-blue-600/8 border-blue-500/40'
          : 'bg-slate-800/30 border-slate-700/40 hover:border-slate-500/40'
      }`}
    >
      <input
        type="checkbox"
        id={id}
        checked={checked}
        onChange={onChange}
        className="custom-checkbox"
      />
      <div>
        <span className={`text-sm ${checked ? 'text-slate-200' : 'text-slate-300'}`}>{label}</span>
        {note && <p className="text-xs text-amber-400/80 mt-0.5">⚠️ {note}</p>}
      </div>
    </label>
  )
}

// ── Component: Vital Input ────────────────────────────────────
function VitalInput({ label, unit, value, onChange, min, max, placeholder, helper }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-300 mb-1.5">
        {label}
        {unit && <span className="text-slate-500 font-normal ml-1">({unit})</span>}
      </label>
      <input
        type="number"
        value={value}
        onChange={e => onChange(e.target.value)}
        min={min}
        max={max}
        placeholder={placeholder}
        className="w-full px-4 py-3 rounded-lg bg-slate-800 border border-slate-600/50 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-all text-sm"
      />
      {helper && <p className="text-xs text-slate-500 mt-1">{helper}</p>}
    </div>
  )
}

// ── Component: Risk Badge ─────────────────────────────────────
function RiskBadge({ riskLevel }) {
  const labels = {
    HIGH: { text: 'HIGH RISK', color: 'bg-red-500', pulse: true },
    MODERATE: { text: 'MODERATE RISK', color: 'bg-amber-500', pulse: false },
    LOW: { text: 'LOW RISK', color: 'bg-blue-500', pulse: false },
    VERY_LOW: { text: 'VERY LOW RISK', color: 'bg-emerald-500', pulse: false },
  }
  const cfg = labels[riskLevel] || labels.LOW
  return (
    <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold text-white ${cfg.color}`}>
      {cfg.pulse && <span className="w-2 h-2 rounded-full bg-white animate-pulse" />}
      {cfg.text}
    </span>
  )
}

// ── Component: Action Item ────────────────────────────────────
function ActionItem({ priority, text, ref: refCode }) {
  const colors = {
    IMMEDIATE: 'border-red-500/50 bg-red-500/5',
    HIGH: 'border-amber-500/50 bg-amber-500/5',
    MEDIUM: 'border-blue-500/30 bg-blue-500/5',
    LOW: 'border-slate-600/40 bg-slate-800/30',
  }
  const labels = {
    IMMEDIATE: { text: 'IMMEDIATE', color: 'text-red-400 bg-red-500/10' },
    HIGH: { text: 'URGENT', color: 'text-amber-400 bg-amber-500/10' },
    MEDIUM: { text: 'ACTION', color: 'text-blue-400 bg-blue-500/10' },
    LOW: { text: 'MONITOR', color: 'text-slate-400 bg-slate-700/50' },
  }
  const lbl = labels[priority] || labels.LOW
  return (
    <div className={`flex items-start gap-3 p-3.5 rounded-lg border ${colors[priority] || colors.LOW}`}>
      <span className={`shrink-0 text-xs font-bold px-2 py-0.5 rounded-full whitespace-nowrap mt-0.5 ${lbl.color}`}>
        {lbl.text}
      </span>
      <div className="flex-1">
        <p className="text-sm text-slate-200">{text}</p>
        {refCode && <p className="text-xs text-slate-500 mt-0.5">NICE NG253 §{refCode}</p>}
      </div>
    </div>
  )
}

// ── NEWS2 Score Display ───────────────────────────────────────
function NEWS2ScoreDisplay({ score, breakdown }) {
  const getBandColor = (s) => {
    if (s >= 7) return 'text-red-400'
    if (s >= 5) return 'text-amber-400'
    if (s >= 1) return 'text-blue-400'
    return 'text-emerald-400'
  }
  const getBand = (s) => {
    if (s >= 7) return 'High Risk'
    if (s >= 5) return 'Moderate Risk'
    if (s >= 1) return 'Low Risk'
    return 'Very Low Risk'
  }
  return (
    <div className="bg-slate-800/60 rounded-xl border border-slate-700/50 p-5">
      <div className="flex items-center justify-between mb-4">
        <h4 className="font-semibold text-slate-200">NEWS2 Score</h4>
        <div className="text-right">
          <span className={`text-4xl font-bold ${getBandColor(score)}`}>{score}</span>
          <p className={`text-xs font-medium mt-0.5 ${getBandColor(score)}`}>{getBand(score)}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {Object.entries(breakdown).map(([key, val]) => (
          <div key={key} className={`flex justify-between items-center px-3 py-2 rounded-lg text-xs ${val >= 3 ? 'bg-red-500/10 border border-red-500/30' : val >= 2 ? 'bg-amber-500/10' : val >= 1 ? 'bg-blue-500/10' : 'bg-slate-700/30'}`}>
            <span className="text-slate-400">{NEWS2_PARAM_LABELS[key] || key}</span>
            <span className={`font-bold ml-2 ${val >= 3 ? 'text-red-400' : val >= 2 ? 'text-amber-400' : val >= 1 ? 'text-blue-400' : 'text-slate-400'}`}>{val}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── MAIN APP ──────────────────────────────────────────────────
export default function SepsisAssessApp() {
  const [currentStep, setCurrentStep] = useState(STEPS.LANDING)
  const [stepEnter, setStepEnter] = useState(true)

  // Core state
  const [setting, setSetting] = useState(null) // 'COMMUNITY' | 'ACUTE'
  const [suspicionConfirmed, setSuspicionConfirmed] = useState(null)
  const [vulnerabilityFactors, setVulnerabilityFactors] = useState({})
  const [neutropenicFlag, setNeutropenicFlag] = useState(false)

  // Community criteria
  const [highRiskChecked, setHighRiskChecked] = useState({})
  const [modRiskChecked, setModRiskChecked] = useState({})

  // Acute vitals
  const [vitals, setVitals] = useState({
    respiratoryRate: '',
    spo2: '',
    supplementalO2: false,
    systolicBP: '',
    heartRate: '',
    consciousness: 'A',
    temperature: '',
    chronicHypercapnia: false,
  })

  // Clinical flags (acute)
  const [clinicalFlags, setClinicalFlags] = useState({
    mottledAshen: false,
    purpuricRash: false,
    cyanosis: false,
    deteriorating: false,
  })

  // Extra for management
  const [lactateHigh, setLactateHigh] = useState(null)
  const [aki, setAki] = useState(null)

  // Result
  const [result, setResult] = useState(null)

  const navigate = (step) => {
    setStepEnter(false)
    setTimeout(() => {
      setCurrentStep(step)
      setStepEnter(true)
    }, 150)
  }

  const toggleVulnerability = (id, isNeutropenic) => {
    setVulnerabilityFactors(prev => ({ ...prev, [id]: !prev[id] }))
    if (isNeutropenic && !vulnerabilityFactors[id]) {
      setNeutropenicFlag(true)
    } else if (isNeutropenic && vulnerabilityFactors[id]) {
      // Check if any other neutropenic factor still checked
      const other = VULNERABILITY_FACTORS
        .filter(f => f.special === 'neutropenic' && f.id !== id)
        .some(f => vulnerabilityFactors[f.id])
      setNeutropenicFlag(other)
    }
  }

  const computeResult = () => {
    if (setting === 'COMMUNITY') {
      const riskResult = getCommunityRisk(highRiskChecked, modRiskChecked)
      const plan = getManagementPlan('COMMUNITY', riskResult.riskLevel)
      setResult({ setting, ...riskResult, plan, vulnerabilityFactors, neutropenicFlag })
    } else {
      const news2 = calculateNEWS2(vitals)
      const riskResult = getAcuteRisk(news2, clinicalFlags)
      const plan = getManagementPlan('ACUTE', riskResult.riskLevel, {
        singleParam3: news2.singleParam3,
        lactateHigh,
        aki,
        newsScore: news2.score,
      })
      setResult({
        setting,
        news2,
        ...riskResult,
        plan,
        clinicalFlags,
        vulnerabilityFactors,
        neutropenicFlag,
        lactateHigh,
        aki,
      })
    }
    navigate(STEPS.RESULT)
  }

  const resetAll = () => {
    setSetting(null); setSuspicionConfirmed(null); setVulnerabilityFactors({})
    setNeutropenicFlag(false); setHighRiskChecked({}); setModRiskChecked({})
    setVitals({ respiratoryRate: '', spo2: '', supplementalO2: false, systolicBP: '', heartRate: '', consciousness: 'A', temperature: '', chronicHypercapnia: false })
    setClinicalFlags({ mottledAshen: false, purpuricRash: false, cyanosis: false, deteriorating: false })
    setLactateHigh(null); setAki(null); setResult(null)
    navigate(STEPS.LANDING)
  }

  const news2Result = setting === 'ACUTE' && vitals.respiratoryRate ? calculateNEWS2(vitals) : null

  // ── LANDING ───────────────────────────────────────────────
  if (currentStep === STEPS.LANDING) {
    return (
      <div className="min-h-screen flex flex-col" style={{ background: 'radial-gradient(ellipse at 20% 20%, #0f1e3d 0%, #0a0f1e 60%)' }}>
        {/* Header */}
        <header className="px-6 py-5 border-b border-slate-800/60">
          <div className="max-w-2xl mx-auto flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-red-500/10 border border-red-500/30 flex items-center justify-center text-lg">🩺</div>
            <div>
              <h1 className="text-sm font-bold text-slate-200 tracking-wide">SepsisAssess</h1>
              <p className="text-xs text-slate-500">NICE NG253 · Adults ≥16</p>
            </div>
            <span className="ml-auto text-xs px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 font-medium">Nov 2025</span>
          </div>
        </header>

        {/* Hero */}
        <main className="flex-1 flex flex-col items-center justify-center px-6 py-16">
          <div className={`max-w-lg w-full text-center step-enter ${stepEnter ? 'opacity-100' : 'opacity-0'}`}>
            {/* Icon */}
            <div className="relative mx-auto w-20 h-20 mb-8">
              <div className="absolute inset-0 rounded-2xl bg-red-500/20 animate-pulse-slow" />
              <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-red-500/20 to-rose-600/10 border border-red-500/30 flex items-center justify-center text-4xl">
                🫀
              </div>
            </div>

            <h1 className="text-4xl font-bold text-slate-100 leading-tight mb-3" style={{ fontFamily: 'Playfair Display, Georgia, serif' }}>
              Sepsis Assessment
              <span className="block text-2xl text-slate-400 mt-1 font-semibold">Clinical Decision Support</span>
            </h1>

            <p className="text-slate-400 text-sm leading-relaxed mb-2">
              Structured assessment for suspected sepsis in adults ≥16 (non-pregnant) based on{' '}
              <span className="text-blue-400 font-medium">NICE Guideline NG253</span> — recognition, risk stratification and early management.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-500 mb-10">
              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-blue-500" />Community & Acute Settings</span>
              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-purple-500" />NEWS2 Scoring</span>
              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />Risk-stratified Management</span>
            </div>

            <button
              onClick={() => navigate(STEPS.SETTING)}
              className="w-full py-4 rounded-xl font-semibold text-white transition-all duration-200 text-base"
              style={{ background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)', boxShadow: '0 4px 24px rgba(239,68,68,0.25)' }}
            >
              Begin Assessment →
            </button>

            {/* Disclaimer */}
            <div className="mt-8 p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 text-left">
              <p className="text-xs text-amber-400/80 font-medium mb-1">⚠️ Clinical Decision Support Only</p>
              <p className="text-xs text-slate-500 leading-relaxed">
                This tool is an aid to clinical decision-making and does not replace professional judgement. Always apply recommendations in the context of the individual patient. NICE NG253 excludes pregnant/recently pregnant people.
              </p>
            </div>
          </div>
        </main>
      </div>
    )
  }

  // ── RESULT PAGE ───────────────────────────────────────────
  if (currentStep === STEPS.RESULT && result) {
    const rCol = RISK_COLORS[result.riskLevel] || RISK_COLORS.LOW
    const plan = result.plan
    const isAcute = result.setting === 'ACUTE'

    return (
      <div className="min-h-screen" style={{ background: 'radial-gradient(ellipse at 20% 20%, #0f1e3d 0%, #0a0f1e 60%)' }}>
        <header className="sticky top-0 z-10 px-6 py-4 border-b border-slate-800/60 backdrop-blur-sm bg-slate-950/80">
          <div className="max-w-2xl mx-auto flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-red-500/10 border border-red-500/30 flex items-center justify-center text-base">🩺</div>
            <span className="text-sm font-bold text-slate-200">SepsisAssess</span>
            <span className="ml-auto text-xs text-slate-500">NICE NG253</span>
            <button onClick={resetAll} className="ml-4 text-xs px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700 transition-all no-print">
              ↺ New Assessment
            </button>
          </div>
        </header>

        <main className="max-w-2xl mx-auto px-4 py-8 space-y-6 step-enter">
          {/* Neutropenic alert */}
          {result.neutropenicFlag && (
            <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/30 flex gap-3">
              <span className="text-xl">⚡</span>
              <div>
                <p className="text-sm font-bold text-purple-300">Neutropenic Sepsis — Refer Immediately</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Patient has risk factors for neutropenic sepsis (§1.1.10–1.1.12). Refer immediately to secondary/tertiary care. Manage per NICE neutropenic sepsis guideline.
                </p>
              </div>
            </div>
          )}

          {/* Main risk card */}
          <div className={`rounded-2xl border p-6 ${rCol.bg} ${rCol.border}`}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <p className="text-xs font-medium tracking-widest text-slate-400 uppercase mb-2">
                  {isAcute ? 'Acute Hospital Setting' : 'Community / Custodial Setting'}
                </p>
                <h2 className="text-2xl font-bold text-slate-100" style={{ fontFamily: 'Playfair Display, Georgia, serif' }}>
                  {plan.headline}
                </h2>
              </div>
              <RiskBadge riskLevel={result.riskLevel} />
            </div>

            {plan.timeTarget && (
              <div className="flex items-center gap-2 text-sm font-medium text-slate-300 bg-slate-800/60 rounded-lg px-3 py-2 mb-4">
                <span>⏱</span> {plan.timeTarget}
              </div>
            )}

            {/* Risk reasons */}
            <div className="flex flex-wrap gap-2">
              {result.riskReason?.map((r, i) => (
                <span key={i} className="text-xs px-2.5 py-1 rounded-full bg-slate-800/60 text-slate-300 border border-slate-700/60">
                  {r}
                </span>
              ))}
            </div>
          </div>

          {/* NEWS2 breakdown (acute only) */}
          {isAcute && result.news2 && (
            <NEWS2ScoreDisplay score={result.news2.score} breakdown={result.news2.breakdown} />
          )}

          {/* Single param 3 warning */}
          {isAcute && result.news2?.singleParam3?.length > 0 && (
            <div className="p-4 rounded-xl bg-orange-500/10 border border-orange-500/30">
              <p className="text-sm font-bold text-orange-300 mb-1">⚠️ Single Parameter: 3 Points</p>
              <p className="text-xs text-slate-400">
                Parameter(s): <strong className="text-slate-300">{result.news2.singleParam3.map(([k]) => NEWS2_PARAM_LABELS[k] || k).join(', ')}</strong>.
                Use clinical judgement — if due to current infection, consider managing at higher risk level (§1.8.18/1.8.24).
              </p>
            </div>
          )}

          {/* Community criteria summary */}
          {!isAcute && (
            <div className="bg-slate-800/40 rounded-xl border border-slate-700/40 p-4">
              <h4 className="text-sm font-semibold text-slate-200 mb-3">Criteria Summary</h4>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className={`p-3 rounded-lg ${result.highCount > 0 ? 'bg-red-500/10 border border-red-500/30' : 'bg-slate-700/30'}`}>
                  <p className="text-xs text-slate-400 mb-1">High-risk criteria</p>
                  <p className={`text-xl font-bold ${result.highCount > 0 ? 'text-red-400' : 'text-slate-400'}`}>{result.highCount}</p>
                </div>
                <div className={`p-3 rounded-lg ${result.modCount > 0 ? 'bg-amber-500/10 border border-amber-500/30' : 'bg-slate-700/30'}`}>
                  <p className="text-xs text-slate-400 mb-1">Mod–High criteria</p>
                  <p className={`text-xl font-bold ${result.modCount > 0 ? 'text-amber-400' : 'text-slate-400'}`}>{result.modCount}</p>
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div>
            <h3 className="text-base font-semibold text-slate-200 mb-3">
              {plan.urgency === 'EMERGENCY' ? '🚨' : plan.urgency === 'URGENT' ? '⚠️' : '✅'} Management Actions
            </h3>
            <div className="space-y-2">
              {plan.actions?.map((action, i) => (
                <ActionItem key={i} {...action} />
              ))}
            </div>
          </div>

          {/* Investigations */}
          {plan.bloods && Array.isArray(plan.bloods) && (
            <div className="bg-slate-800/40 rounded-xl border border-slate-700/40 p-5">
              <h4 className="text-sm font-semibold text-slate-200 mb-3">🧪 Blood Tests Required (§1.8.2)</h4>
              <div className="grid grid-cols-2 gap-2">
                {plan.bloods.map((b, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs text-slate-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0" />
                    {b}
                  </div>
                ))}
              </div>
            </div>
          )}
          {plan.bloods && typeof plan.bloods === 'string' && (
            <div className="bg-slate-800/40 rounded-xl border border-slate-700/40 p-4">
              <p className="text-sm text-slate-300"><span className="font-semibold">Bloods:</span> {plan.bloods}</p>
            </div>
          )}

          {/* Antibiotics / Oxygen / Monitoring */}
          <div className="grid grid-cols-1 gap-3">
            {plan.antibiotics && (
              <div className="bg-slate-800/40 rounded-xl border border-slate-700/40 p-4 flex gap-3">
                <span className="text-xl">💊</span>
                <div>
                  <p className="text-xs font-semibold text-slate-300 mb-0.5">Antibiotic Strategy</p>
                  <p className="text-xs text-slate-400">{plan.antibiotics}</p>
                </div>
              </div>
            )}
            {plan.oxygen && (
              <div className="bg-slate-800/40 rounded-xl border border-slate-700/40 p-4 flex gap-3">
                <span className="text-xl">🫁</span>
                <div>
                  <p className="text-xs font-semibold text-slate-300 mb-0.5">Oxygen Target</p>
                  <p className="text-xs text-slate-400">{plan.oxygen}</p>
                </div>
              </div>
            )}
            {plan.monitoring && (
              <div className="bg-slate-800/40 rounded-xl border border-slate-700/40 p-4 flex gap-3">
                <span className="text-xl">📈</span>
                <div>
                  <p className="text-xs font-semibold text-slate-300 mb-0.5">Monitoring</p>
                  <p className="text-xs text-slate-400">{plan.monitoring}</p>
                </div>
              </div>
            )}
          </div>

          {/* Source control */}
          <div className="bg-slate-800/40 rounded-xl border border-slate-700/40 p-5">
            <h4 className="text-sm font-semibold text-slate-200 mb-3">🔍 Source Identification (§1.11)</h4>
            <div className="space-y-2 text-xs text-slate-400">
              <p>• Tailor investigations to clinical history and examination findings</p>
              <p>• Consider <strong className="text-slate-300">urine analysis</strong> and <strong className="text-slate-300">chest X-ray</strong> in all suspected sepsis</p>
              <p>• Consider <strong className="text-slate-300">abdominal/pelvic imaging</strong> if no source found after initial assessment</p>
              {isAcute && <p>• Take microbiological/blood samples <strong className="text-slate-300">before</strong> giving antimicrobials</p>}
              <p>• Involve relevant surgical team early if surgical/radiological intervention appropriate (§1.11.4)</p>
            </div>
          </div>

          {/* Vulnerability factors present */}
          {Object.values(result.vulnerabilityFactors).some(Boolean) && (
            <div className="bg-amber-500/5 rounded-xl border border-amber-500/20 p-4">
              <h4 className="text-xs font-semibold text-amber-400 mb-2">⚠️ Vulnerability Factors Noted (§1.2.1)</h4>
              <div className="flex flex-wrap gap-2">
                {VULNERABILITY_FACTORS
                  .filter(f => result.vulnerabilityFactors[f.id])
                  .map(f => (
                    <span key={f.id} className="text-xs px-2 py-1 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
                      {f.label.split(' — ')[0].substring(0, 40)}{f.label.length > 40 ? '…' : ''}
                    </span>
                  ))}
              </div>
            </div>
          )}

          {/* Note */}
          {plan.note && (
            <div className="bg-blue-500/5 rounded-xl border border-blue-500/20 p-4">
              <p className="text-xs text-blue-300">{plan.note}</p>
            </div>
          )}

          {/* Info & discharge */}
          <div className="bg-slate-800/40 rounded-xl border border-slate-700/40 p-5">
            <h4 className="text-sm font-semibold text-slate-200 mb-3">📋 Information & Discharge (§1.12–1.16)</h4>
            <div className="space-y-1.5 text-xs text-slate-400">
              <p>• Nominate care team member to give information to family/carers (§1.13.1)</p>
              <p>• Explain: what sepsis is, investigations, management plan, and regular updates (§1.13.2–3)</p>
              <p>• At discharge: provide verbal and written information on symptoms to monitor and when/how to seek urgent help (§1.14.1)</p>
              <p>• Ensure discharge notification to GP includes sepsis diagnosis (§1.16.2)</p>
              <p>• Provide info on national sepsis charities and support groups (§1.16.4)</p>
            </div>
          </div>

          {/* Footer disclaimer */}
          <div className="p-4 rounded-xl bg-slate-800/30 border border-slate-700/30 text-center">
            <p className="text-xs text-slate-500">
              Based on NICE Guideline NG253 (Published November 2025, amended January 2026). For clinical decision support only. Apply with professional judgement in context of individual patient needs.
            </p>
          </div>

          <button
            onClick={resetAll}
            className="w-full py-3 rounded-xl font-semibold text-slate-300 bg-slate-800 border border-slate-700 hover:bg-slate-700 transition-all no-print"
          >
            ↺ Start New Assessment
          </button>
        </main>
      </div>
    )
  }

  // ── STEP LAYOUT WRAPPER ───────────────────────────────────
  const stepNums = {
    [STEPS.SETTING]: 1,
    [STEPS.SUSPICION]: 2,
    [STEPS.VULNERABILITY]: 3,
    [STEPS.COMMUNITY_CRITERIA]: 4,
    [STEPS.ACUTE_VITALS]: 4,
    [STEPS.ACUTE_NEWS2_CLINICAL]: 4,
  }
  const stepNum = stepNums[currentStep] || 1
  const stepLabelMap = {
    [STEPS.SETTING]: 'Select Clinical Setting',
    [STEPS.SUSPICION]: 'Confirm Sepsis Suspicion',
    [STEPS.VULNERABILITY]: 'Identify Vulnerability Factors',
    [STEPS.COMMUNITY_CRITERIA]: 'Apply Risk Criteria (Table 1)',
    [STEPS.ACUTE_VITALS]: 'Enter Vital Signs for NEWS2',
    [STEPS.ACUTE_NEWS2_CLINICAL]: 'Clinical Concern Flags & Extras',
  }

  return (
    <div className="min-h-screen" style={{ background: 'radial-gradient(ellipse at 20% 20%, #0f1e3d 0%, #0a0f1e 60%)' }}>
      <header className="sticky top-0 z-10 px-6 py-4 border-b border-slate-800/60 backdrop-blur-sm bg-slate-950/80">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <button
            onClick={() => navigate(currentStep - 1 < STEPS.SETTING ? STEPS.LANDING : currentStep - 1)}
            className="text-slate-400 hover:text-slate-200 transition-colors text-sm"
          >
            ← Back
          </button>
          <div className="mx-auto">
            <p className="text-xs font-bold text-center text-slate-200 tracking-wide">SepsisAssess · NICE NG253</p>
          </div>
          <span className="text-xs text-slate-500 whitespace-nowrap">Step {stepNum}/5</span>
        </div>
      </header>

      <main className={`max-w-2xl mx-auto px-4 py-8 ${stepEnter ? 'step-enter' : 'opacity-0'}`}>
        <StepHeader step={stepNum} label={stepLabelMap[currentStep]} total={5} />

        {/* ── STEP 1: Setting ── */}
        {currentStep === STEPS.SETTING && (
          <div className="space-y-4">
            <div className="bg-slate-800/30 rounded-xl border border-slate-700/40 p-4 mb-6">
              <p className="text-xs text-slate-400">
                <strong className="text-slate-300">§1.1.1</strong> Think 'could this be sepsis?' if the person presents with symptoms or signs suggesting possible infection. Sepsis may present non-specifically — e.g., feeling very unwell — and may not involve fever.
              </p>
            </div>
            <h2 className="text-lg font-bold text-slate-100 mb-4">Where is this patient being assessed?</h2>
            <OptionCard
              selected={setting === 'COMMUNITY'}
              onClick={() => setSetting('COMMUNITY')}
              icon="🏡"
              title="Community or Custodial Setting"
              subtitle="GP practice, care home, prison, community nursing, telephone/video triage"
            />
            <OptionCard
              selected={setting === 'ACUTE'}
              onClick={() => setSetting('ACUTE')}
              icon="🏥"
              title="Acute Hospital, Mental Health Unit or Ambulance"
              subtitle="Emergency Department, acute ward, ambulance — NEWS2 applies"
            />
            <button
              disabled={!setting}
              onClick={() => navigate(STEPS.SUSPICION)}
              className="w-full mt-4 py-3.5 rounded-xl font-semibold text-white transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              style={setting ? { background: 'linear-gradient(135deg, #3b82f6 0%, #6d28d9 100%)' } : { background: '#334155' }}
            >
              Continue →
            </button>
          </div>
        )}

        {/* ── STEP 2: Suspicion ── */}
        {currentStep === STEPS.SUSPICION && (
          <div className="space-y-4">
            <div className="bg-red-500/5 rounded-xl border border-red-500/20 p-4 mb-6">
              <p className="text-xs text-slate-400">
                <strong className="text-red-400">§1.1.2</strong> Take into account that people with sepsis may have non-specific, non-localised presentations and may NOT have a high temperature. Consider infection as a trigger in any unexplained deterioration.
              </p>
            </div>
            <h2 className="text-lg font-bold text-slate-100 mb-4">Is infection suspected or confirmed?</h2>
            <p className="text-sm text-slate-400 mb-4">
              Has the patient presented with symptoms or signs suggesting possible infection (respiratory, urinary, skin, abdominal, or other source)?
            </p>
            <OptionCard
              selected={suspicionConfirmed === true}
              onClick={() => setSuspicionConfirmed(true)}
              icon="✅"
              title="Yes — infection is suspected or confirmed"
              subtitle="Proceed to full sepsis assessment"
            />
            <OptionCard
              selected={suspicionConfirmed === false}
              onClick={() => setSuspicionConfirmed(false)}
              icon="❓"
              title="Uncertain / possibly non-infective"
              subtitle="Consider alternative diagnoses; remain vigilant for sepsis"
            />
            <div className="bg-slate-800/30 rounded-xl border border-slate-700/40 p-3 mt-2">
              <p className="text-xs text-slate-400">
                <strong className="text-slate-300">§1.1.3</strong> Pay particular attention to concerns expressed by patient, family, or carers — e.g., changes from usual behaviour.
              </p>
            </div>
            {suspicionConfirmed === false && (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30">
                <p className="text-sm font-medium text-amber-300">Continue with caution</p>
                <p className="text-xs text-slate-400 mt-1">
                  Sepsis may present atypically. Continue with assessment if there is any clinical doubt. Do not rule out sepsis based on absence of fever alone.
                </p>
              </div>
            )}
            <button
              disabled={suspicionConfirmed === null}
              onClick={() => navigate(STEPS.VULNERABILITY)}
              className="w-full mt-4 py-3.5 rounded-xl font-semibold text-white transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              style={suspicionConfirmed !== null ? { background: 'linear-gradient(135deg, #3b82f6 0%, #6d28d9 100%)' } : { background: '#334155' }}
            >
              Continue →
            </button>
          </div>
        )}

        {/* ── STEP 3: Vulnerability ── */}
        {currentStep === STEPS.VULNERABILITY && (
          <div className="space-y-4">
            <div className="bg-slate-800/30 rounded-xl border border-slate-700/40 p-4 mb-4">
              <p className="text-xs text-slate-400">
                <strong className="text-slate-300">§1.2.1</strong> Tick all applicable factors. These increase risk of developing sepsis or sepsis not being identified promptly. They do not independently stratify risk but heighten clinical vigilance.
              </p>
            </div>
            <h2 className="text-lg font-bold text-slate-100 mb-4">Vulnerability Risk Factors</h2>

            {['Age', 'Ethnicity', 'Clinical', 'Communication', 'Social', 'Special'].map(group => {
              const factors = VULNERABILITY_FACTORS.filter(f => f.group === group)
              return (
                <div key={group}>
                  <p className="text-xs font-medium tracking-widest text-slate-500 uppercase mb-2">{group}</p>
                  <div className="space-y-2 mb-4">
                    {factors.map(f => (
                      <CheckItem
                        key={f.id}
                        id={f.id}
                        label={f.label}
                        note={f.note}
                        checked={!!vulnerabilityFactors[f.id]}
                        onChange={() => toggleVulnerability(f.id, f.special === 'neutropenic')}
                      />
                    ))}
                  </div>
                </div>
              )
            })}

            {neutropenicFlag && (
              <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/30">
                <p className="text-sm font-bold text-purple-300">⚡ Neutropenic Sepsis Flag</p>
                <p className="text-xs text-slate-400 mt-1">
                  §1.1.10–1.1.12: Refer immediately to secondary/tertiary care. Treat per NICE neutropenic sepsis guideline regardless of other findings.
                </p>
              </div>
            )}

            <button
              onClick={() => navigate(setting === 'COMMUNITY' ? STEPS.COMMUNITY_CRITERIA : STEPS.ACUTE_VITALS)}
              className="w-full mt-4 py-3.5 rounded-xl font-semibold text-white transition-all"
              style={{ background: 'linear-gradient(135deg, #3b82f6 0%, #6d28d9 100%)' }}
            >
              Continue →
            </button>
          </div>
        )}

        {/* ── STEP 4A: Community Risk Criteria ── */}
        {currentStep === STEPS.COMMUNITY_CRITERIA && (
          <div className="space-y-6">
            <div className="bg-slate-800/30 rounded-xl border border-slate-700/40 p-4">
              <p className="text-xs text-slate-400">
                <strong className="text-slate-300">§1.5.1–1.5.2 & Table 1</strong> Grade risk of severe illness/death using history, physical examination, and these criteria. Check ALL that apply.
              </p>
            </div>

            {/* High risk */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                <h3 className="text-sm font-bold text-red-400 uppercase tracking-widest">High-Risk Criteria</h3>
              </div>
              <div className="space-y-2">
                {Object.entries(HIGH_RISK_CRITERIA).map(([id, c]) => (
                  <CheckItem
                    key={id}
                    id={`high_${id}`}
                    label={`${c.icon} ${c.label}`}
                    checked={!!highRiskChecked[id]}
                    onChange={() => setHighRiskChecked(prev => ({ ...prev, [id]: !prev[id] }))}
                  />
                ))}
              </div>
            </div>

            {/* Moderate-High risk */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <h3 className="text-sm font-bold text-amber-400 uppercase tracking-widest">Moderate-to-High Risk Criteria</h3>
              </div>
              <div className="space-y-2">
                {Object.entries(MODERATE_HIGH_RISK_CRITERIA).map(([id, c]) => (
                  <CheckItem
                    key={id}
                    id={`mod_${id}`}
                    label={`${c.icon} ${c.label}`}
                    checked={!!modRiskChecked[id]}
                    onChange={() => setModRiskChecked(prev => ({ ...prev, [id]: !prev[id] }))}
                  />
                ))}
              </div>
            </div>

            <button
              onClick={computeResult}
              className="w-full py-3.5 rounded-xl font-semibold text-white transition-all"
              style={{ background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)' }}
            >
              Calculate Risk Level →
            </button>
          </div>
        )}

        {/* ── STEP 4B: Acute — Vitals / NEWS2 ── */}
        {currentStep === STEPS.ACUTE_VITALS && (
          <div className="space-y-5">
            <div className="bg-slate-800/30 rounded-xl border border-slate-700/40 p-4">
              <p className="text-xs text-slate-400">
                <strong className="text-slate-300">§1.1.8 & 1.6.1–1.6.2</strong> Use NEWS2 to grade risk in acute hospital settings, acute mental health settings and ambulances. Interpret within the context of the patient's physiology and comorbidities.
              </p>
            </div>
            <h2 className="text-lg font-bold text-slate-100 mb-2">Vital Signs — NEWS2 Calculator</h2>

            {/* Live NEWS2 preview */}
            {news2Result && (
              <div className={`flex items-center justify-between px-4 py-3 rounded-xl border ${
                news2Result.score >= 7 ? 'bg-red-500/10 border-red-500/30' :
                news2Result.score >= 5 ? 'bg-amber-500/10 border-amber-500/30' :
                news2Result.score >= 1 ? 'bg-blue-500/10 border-blue-500/30' :
                'bg-emerald-500/10 border-emerald-500/30'
              }`}>
                <span className="text-sm text-slate-300">Current NEWS2</span>
                <span className={`text-2xl font-bold ${
                  news2Result.score >= 7 ? 'text-red-400' :
                  news2Result.score >= 5 ? 'text-amber-400' :
                  news2Result.score >= 1 ? 'text-blue-400' : 'text-emerald-400'
                }`}>{news2Result.score}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <VitalInput label="Respiratory Rate" unit="br/min" value={vitals.respiratoryRate}
                onChange={v => setVitals(p => ({...p, respiratoryRate: v}))}
                min={0} max={60} placeholder="e.g. 18" helper="Normal: 12–20" />
              <VitalInput label="SpO₂" unit="%" value={vitals.spo2}
                onChange={v => setVitals(p => ({...p, spo2: v}))}
                min={50} max={100} placeholder="e.g. 98" helper="Probe accuracy ↓ in dark skin" />
              <VitalInput label="Systolic BP" unit="mmHg" value={vitals.systolicBP}
                onChange={v => setVitals(p => ({...p, systolicBP: v}))}
                min={40} max={280} placeholder="e.g. 120" helper="Interpret vs. baseline" />
              <VitalInput label="Heart Rate" unit="bpm" value={vitals.heartRate}
                onChange={v => setVitals(p => ({...p, heartRate: v}))}
                min={20} max={250} placeholder="e.g. 80" helper="Consider new arrhythmia" />
              <VitalInput label="Temperature" unit="°C" value={vitals.temperature}
                onChange={v => setVitals(p => ({...p, temperature: v}))}
                min={32} max={43} placeholder="e.g. 37.5" helper="Elderly/frail may not have fever" />
            </div>

            {/* Consciousness */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Consciousness (ACVPU)</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setVitals(p => ({...p, consciousness: 'A'}))}
                  className={`py-3 rounded-xl text-sm font-medium border transition-all ${vitals.consciousness === 'A' ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300' : 'bg-slate-800/50 border-slate-700/40 text-slate-400'}`}
                >
                  ✓ Alert (A) — 0 pts
                </button>
                <button
                  onClick={() => setVitals(p => ({...p, consciousness: 'CVPU'}))}
                  className={`py-3 rounded-xl text-sm font-medium border transition-all ${vitals.consciousness === 'CVPU' ? 'bg-red-500/10 border-red-500/40 text-red-300' : 'bg-slate-800/50 border-slate-700/40 text-slate-400'}`}
                >
                  ⚠ New C/V/P/U — 3 pts
                </button>
              </div>
              <p className="text-xs text-slate-500 mt-1">C = New Confusion, V = Voice, P = Pain, U = Unresponsive</p>
            </div>

            {/* Supplemental O2 */}
            <CheckItem
              id="supp_o2"
              label="Patient on supplemental oxygen (+2 points)"
              checked={vitals.supplementalO2}
              onChange={() => setVitals(p => ({...p, supplementalO2: !p.supplementalO2}))}
            />
            <CheckItem
              id="hypercapnia"
              label="Known chronic hypercapnic respiratory failure (e.g. COPD) — use SpO₂ Scale 2"
              checked={vitals.chronicHypercapnia}
              onChange={() => setVitals(p => ({...p, chronicHypercapnia: !p.chronicHypercapnia}))}
            />

            <button
              disabled={!vitals.respiratoryRate || !vitals.spo2 || !vitals.systolicBP || !vitals.heartRate || !vitals.temperature}
              onClick={() => navigate(STEPS.ACUTE_NEWS2_CLINICAL)}
              className="w-full py-3.5 rounded-xl font-semibold text-white transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              style={{ background: 'linear-gradient(135deg, #3b82f6 0%, #6d28d9 100%)' }}
            >
              Continue →
            </button>
          </div>
        )}

        {/* ── STEP 4C: Acute — Clinical Flags + Extras ── */}
        {currentStep === STEPS.ACUTE_NEWS2_CLINICAL && (
          <div className="space-y-6">
            {news2Result && (
              <NEWS2ScoreDisplay score={news2Result.score} breakdown={news2Result.breakdown} />
            )}

            {/* Single param warning */}
            {news2Result?.singleParam3?.length > 0 && (
              <div className="p-4 rounded-xl bg-orange-500/10 border border-orange-500/30">
                <p className="text-sm font-bold text-orange-300">⚠️ Single Parameter = 3 Points</p>
                <p className="text-xs text-slate-400 mt-1">
                  §1.6.2: A single parameter contributing 3 points requires high-priority review by FY2+ clinician.
                  Parameters: <strong>{news2Result.singleParam3.map(([k]) => NEWS2_PARAM_LABELS[k] || k).join(', ')}</strong>
                </p>
              </div>
            )}

            {/* Clinical flags */}
            <div>
              <h3 className="text-sm font-bold text-slate-200 mb-3">Clinical Concern Flags (§1.6.3–1.6.4)</h3>
              <p className="text-xs text-slate-500 mb-3">These may upgrade the risk level beyond what NEWS2 alone suggests.</p>
              <div className="space-y-2">
                <CheckItem id="mottled" label="🔴 Mottled or ashen appearance" checked={clinicalFlags.mottledAshen}
                  onChange={() => setClinicalFlags(p => ({...p, mottledAshen: !p.mottledAshen}))} />
                <CheckItem id="purpuric" label="🔴 Non-blanching petechial or purpuric rash" checked={clinicalFlags.purpuricRash}
                  onChange={() => setClinicalFlags(p => ({...p, purpuricRash: !p.purpuricRash}))} />
                <CheckItem id="cyanosis" label="🔵 Cyanosis of skin, lips or tongue" checked={clinicalFlags.cyanosis}
                  onChange={() => setClinicalFlags(p => ({...p, cyanosis: !p.cyanosis}))} />
                <CheckItem id="deteriorating" label="📉 Deterioration or lack of improvement since previous NEWS2/intervention" checked={clinicalFlags.deteriorating}
                  onChange={() => setClinicalFlags(p => ({...p, deteriorating: !p.deteriorating}))} />
              </div>
            </div>

            {/* Hypoperfusion markers (relevant for moderate) */}
            {news2Result && news2Result.score >= 5 && news2Result.score <= 6 && (
              <div>
                <h3 className="text-sm font-bold text-slate-200 mb-3">Hypoperfusion Markers (§1.8.20)</h3>
                <p className="text-xs text-slate-500 mb-3">If present in a moderate-risk patient → manage as HIGH risk.</p>
                <div className="space-y-2">
                  <CheckItem id="lactate_high" label="🧪 Lactate >2 mmol/litre" checked={lactateHigh === true}
                    onChange={() => setLactateHigh(prev => prev === true ? null : true)} />
                  <CheckItem id="aki" label="🫘 Evidence of Acute Kidney Injury (AKI)" checked={aki === true}
                    onChange={() => setAki(prev => prev === true ? null : true)} />
                </div>
              </div>
            )}

            {/* SpO2 warning */}
            <div className="p-3 rounded-xl bg-slate-800/30 border border-slate-700/30">
              <p className="text-xs text-slate-500">
                <strong className="text-slate-400">§1.4.10 / 1.10.1:</strong> Difficulty measuring peripheral SpO₂ may indicate poor peripheral circulation (shock). Some pulse oximeters overestimate SpO₂ in darker skin tones.
              </p>
            </div>

            <button
              onClick={computeResult}
              className="w-full py-3.5 rounded-xl font-semibold text-white transition-all"
              style={{ background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)' }}
            >
              Generate Management Plan →
            </button>
          </div>
        )}
      </main>
    </div>
  )
}
