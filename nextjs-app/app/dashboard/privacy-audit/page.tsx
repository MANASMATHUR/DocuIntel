'use client';

import { useState } from 'react';
import { DashboardLayout } from '@/components/ui/dashboard-layout';
import { Shield, AlertTriangle, CheckCircle2, FileText, ArrowRight, Upload, RefreshCw, BookOpen, Scale } from 'lucide-react';

const SAMPLE_PRIVACY_NOTICE = `ACME CLOUD ANALYTICS - PRIVACY STATEMENT (SAMPLE)
Last Updated: January 2024

1. Introduction
Welcome to Acme Cloud Analytics ("Acme", "we", "us"). We provide workflow and customer analytics software for modern enterprises.

2. Information We Collect
We collect account registration data including name, email address, company name, and password. When you use our service, we automatically collect telemetry information, device IP addresses, browser cookies, and session replay recordings. For our educational and campus tier, we collect student user identifiers and learning interaction statistics.

3. Sharing With Third Parties
We do not sell personal data. We share personal information with trusted third-party service providers who assist us in operating our website, conducting our business, and providing customer support. These include our cloud hosting providers, analytics partners (including Mixpanel and Google AdSense for behavioral ad delivery), and payment processors.

4. Data Retention
We retain your personal information for as long as necessary to provide you with the services, resolve disputes, and enforce our agreements. Inactive account telemetry is retained to train our machine learning models and improve user experience over time.

5. Security
We implement standard industry administrative and technical safeguards to protect your personal data.

6. Contact Us
If you have any questions about this privacy statement, you can reach out to our support desk at support@acme-analytics-fake.io.`;

export default function PrivacyGapPage() {
  const [activeTab, setActiveTab] = useState('privacy-audit');
  const [noticeText, setNoticeText] = useState(SAMPLE_PRIVACY_NOTICE);
  const [productName, setProductName] = useState('Acme Cloud Analytics & Campus Tier');
  const [targetAudienceUnder18, setTargetAudienceUnder18] = useState(true);
  const [retentionPolicy, setRetentionPolicy] = useState('Indefinite retention of telemetry to train ML models');
  const [grievanceOfficerPublished, setGrievanceOfficerPublished] = useState(false);
  const [subprocessors, setSubprocessors] = useState('AWS S3 (US-East), Stripe, Mixpanel, Google AdSense');
  
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const runAnalysis = async () => {
    setIsAnalyzing(true);
    setError(null);
    try {
      const res = await fetch('/api/privacy/gap-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          privacyNoticeText: noticeText,
          saasProfile: {
            productName,
            dataCategoriesCollected: ['Account details', 'IP Telemetry', 'Session Replays', 'Minor Student IDs'],
            thirdPartySubprocessors: subprocessors.split(',').map(s => s.trim()),
            dataRetentionPolicy: retentionPolicy,
            targetAudienceUnder18,
            cookieTrackingPractices: 'Behavioral ad tracking and session replays',
            grievanceOfficerPublished,
          }
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to analyze');
      setResult(data);
    } catch (err: any) {
      setError(err.message || 'Analysis error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <DashboardLayout activeTab={activeTab} onTabChange={setActiveTab}>
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="border-b pb-6" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-3 mb-2">
            <span className="px-2.5 py-0.5 rounded text-[11px] font-bold tracking-wider uppercase bg-blue-500/10 text-blue-500 border border-blue-500/20">
              Feature 1
            </span>
            <span className="text-[11px] font-semibold text-emerald-600 uppercase tracking-wider">
              Statutory DPDPA 2023 Grounding
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight" style={{ fontFamily: 'var(--font-serif)' }}>
            Privacy-Document Gap Analysis
          </h1>
          <p className="text-sm mt-1 text-[var(--text-secondary)]">
            Upload a sample privacy notice and define operational data flows. The engine detects unfulfilled statutory disclosures and returns verifiable DPDPA 2023 evidence with confidence scoring.
          </p>
          <div className="mt-3 px-3.5 py-2 rounded-md bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 flex items-center gap-2">
            <AlertTriangle size={14} className="shrink-0" />
            <span>
              <strong>Regulatory Disclaimer:</strong> Preliminary compliance assistance tool grounded in DPDPA 2023 provisions. Not definitive legal advice.
            </span>
          </div>
        </div>

        {/* Input Configuration Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Document Input */}
          <div className="p-6 rounded-lg border bg-[var(--bg-surface)] flex flex-col justify-between" style={{ borderColor: 'var(--border)' }}>
            <div>
              <div className="flex items-center justify-between mb-3">
                <label className="text-sm font-semibold flex items-center gap-2">
                  <FileText size={16} className="text-[var(--accent)]" />
                  Sample Privacy Notice Document
                </label>
                <button
                  type="button"
                  onClick={() => setNoticeText(SAMPLE_PRIVACY_NOTICE)}
                  className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                >
                  <RefreshCw size={12} /> Reset Sample
                </button>
              </div>
              <textarea
                value={noticeText}
                onChange={(e) => setNoticeText(e.target.value)}
                rows={14}
                className="w-full text-xs font-mono p-3 rounded border bg-[var(--bg-subtle)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] custom-scrollbar resize-none"
                style={{ borderColor: 'var(--border)' }}
                placeholder="Paste the target privacy policy text here..."
              />
            </div>
            <p className="text-[11px] text-[var(--text-dim)] mt-2">
              Analyzed verbatim against Section 5, 6, 8, 9, 13, and 16 of the Digital Personal Data Protection Act, 2023.
            </p>
          </div>

          {/* Operational SaaS Profile */}
          <div className="p-6 rounded-lg border bg-[var(--bg-surface)] space-y-4" style={{ borderColor: 'var(--border)' }}>
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Scale size={16} className="text-[var(--accent)]" />
              Operational SaaS Data Profile (Ground Truth)
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Specify how the application technically collects, processes, and retains user telemetry in reality.
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-medium text-[var(--text-secondary)] block mb-1">Product Name</label>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  className="w-full p-2 rounded border bg-[var(--bg-subtle)]"
                  style={{ borderColor: 'var(--border)' }}
                />
              </div>

              <div>
                <label className="font-medium text-[var(--text-secondary)] block mb-1">Active Third-Party Subprocessors</label>
                <input
                  type="text"
                  value={subprocessors}
                  onChange={(e) => setSubprocessors(e.target.value)}
                  className="w-full p-2 rounded border bg-[var(--bg-subtle)]"
                  style={{ borderColor: 'var(--border)' }}
                />
              </div>

              <div>
                <label className="font-medium text-[var(--text-secondary)] block mb-1">Technical Retention Practice</label>
                <input
                  type="text"
                  value={retentionPolicy}
                  onChange={(e) => setRetentionPolicy(e.target.value)}
                  className="w-full p-2 rounded border bg-[var(--bg-subtle)]"
                  style={{ borderColor: 'var(--border)' }}
                />
              </div>

              <div className="pt-2 border-t space-y-2.5" style={{ borderColor: 'var(--border)' }}>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={targetAudienceUnder18}
                    onChange={(e) => setTargetAudienceUnder18(e.target.checked)}
                    className="rounded text-[var(--accent)]"
                  />
                  <span>Processes data of minors under 18 years (Triggers Section 9 Invariants)</span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={grievanceOfficerPublished}
                    onChange={(e) => setGrievanceOfficerPublished(e.target.checked)}
                    className="rounded text-[var(--accent)]"
                  />
                  <span>Has published verified Grievance Officer details on website (Section 13)</span>
                </label>
              </div>
            </div>

            <button
              onClick={runAnalysis}
              disabled={isAnalyzing || !noticeText.trim()}
              className="w-full py-2.5 px-4 rounded bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 text-sm font-semibold flex items-center justify-center gap-2 transition-colors mt-4"
            >
              {isAnalyzing ? (
                <>
                  <RefreshCw size={16} className="animate-spin" />
                  Evaluating DPDPA Statutory Provisions...
                </>
              ) : (
                <>
                  <Shield size={16} />
                  Execute DPDPA Gap Analysis
                </>
              )}
            </button>
          </div>
        </div>

        {/* Results Presentation */}
        {result && (
          <div className="space-y-6 pt-4 animate-in fade-in duration-300">
            {/* Top Score Summary Banner */}
            <div className="p-6 rounded-lg border bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-4" style={{ borderColor: 'var(--border)' }}>
              <div>
                <p className="text-xs uppercase tracking-wider text-[var(--text-dim)] font-semibold">Overall DPDPA Compliance Score</p>
                <div className="flex items-baseline gap-3 mt-1">
                  <span className={`text-4xl font-extrabold ${result.overallComplianceScore < 60 ? 'text-rose-600' : 'text-emerald-600'}`}>
                    {result.overallComplianceScore} / 100
                  </span>
                  <span className="text-xs text-[var(--text-dim)]">
                    {result.criticalCount} Critical Statutory Breaches Detected
                  </span>
                </div>
              </div>

              {/* Statutory Checklist Pills */}
              <div className="flex flex-wrap gap-2">
                {result.statutoryChecklist.map((item: any, idx: number) => (
                  <div
                    key={idx}
                    className={`px-3 py-1.5 rounded border text-xs font-medium flex items-center gap-1.5 ${
                      item.status === 'COMPLIANT'
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700'
                        : item.status === 'NON_COMPLIANT'
                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-700'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-700'
                    }`}
                  >
                    {item.status === 'COMPLIANT' ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
                    <span>{item.section}: {item.title}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Findings Cards */}
            <div className="space-y-4">
              <h3 className="text-base font-bold flex items-center gap-2">
                <AlertTriangle size={18} className="text-rose-600" />
                Detected Compliance Findings & Remediation Directives
              </h3>

              {result.findings.map((finding: any) => (
                <div
                  key={finding.id}
                  className="p-5 rounded-lg border bg-[var(--bg-surface)] space-y-3"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          finding.severity === 'CRITICAL'
                            ? 'bg-rose-600 text-white'
                            : finding.severity === 'HIGH'
                            ? 'bg-amber-600 text-white'
                            : 'bg-blue-600 text-white'
                        }`}>
                          {finding.severity}
                        </span>
                        <span className="text-xs font-mono font-semibold text-[var(--text-dim)]">
                          {finding.id}
                        </span>
                        <span className="text-xs font-bold text-[var(--accent)]">
                          {finding.applicableProvision.act} {finding.applicableProvision.section} ({finding.applicableProvision.title})
                        </span>
                      </div>
                      <h4 className="text-sm font-semibold">{finding.finding}</h4>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs text-[var(--text-dim)] block">Calibration Confidence</span>
                      <span className="text-sm font-bold font-mono text-emerald-600">
                        {(finding.confidence * 100).toFixed(0)}%
                      </span>
                    </div>
                  </div>

                  {/* Supporting Evidence Breakdown */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 rounded bg-[var(--bg-subtle)] text-xs border" style={{ borderColor: 'var(--border)' }}>
                    <div>
                      <p className="font-semibold text-[var(--text-dim)] uppercase text-[10px] tracking-wider mb-1">Notice Evidence Excerpt</p>
                      <p className="font-mono text-[var(--text-secondary)] italic">
                        &quot;{finding.supportingEvidence.noticeExcerpt}&quot;
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-[var(--text-dim)] uppercase text-[10px] tracking-wider mb-1">Operational Pipeline Discrepancy</p>
                      <p className="text-[var(--text-secondary)]">
                        {finding.supportingEvidence.pipelineDiscrepancy}
                      </p>
                    </div>
                  </div>

                  {/* Statutory Provision & Remediation */}
                  <div className="text-xs space-y-1.5 pt-1">
                    <p className="text-[var(--text-dim)]">
                      <strong>Statutory Mandate:</strong> {finding.applicableProvision.statutorySummary}
                    </p>
                    <div className="p-2.5 rounded bg-blue-50/60 border border-blue-200/60 text-blue-900">
                      <strong>Suggested Remediation:</strong> {finding.suggestedRemediation}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
