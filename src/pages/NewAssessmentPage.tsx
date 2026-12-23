import { useEffect, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Globe,
  ImagePlus,
  Loader2,
  Play,
  ScanLine,
} from 'lucide-react';
import { DemoModeNotice } from '../components/DemoModeNotice';
import { SatelliteWorkspace } from '../components/SatelliteWorkspace';
import { ErrorState, SkeletonCard } from '../components/StateViews';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../lib/apiClient';
import { DISASTER_LABELS } from '../lib/damageScale';
import type {
  Assessment,
  AssessmentThresholds,
  DisasterType,
  SamplePair,
} from '../types/sitescan';

interface LocalImageMeta {
  name: string;
  sizeBytes: number;
  width: number;
  height: number;
  mime: string;
  dataUrl: string;
}

const DEFAULT_THRESHOLDS: AssessmentThresholds = {
  detectionConfidence: 0.45,
  damageConfidence: 0.4,
  minBuildingAreaPx: 450,
  gridCols: 4,
  gridRows: 3,
};

function readAndMeasureImage(file: File): Promise<LocalImageMeta> {
  return new Promise((resolve, reject) => {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      reject(new Error(`Unsupported format (${file.type || 'unknown'}). Upload PNG, JPEG, or WebP.`));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error(`File exceeds 10 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const img = new Image();
      img.onload = () => {
        resolve({
          name: file.name,
          sizeBytes: file.size,
          width: img.naturalWidth,
          height: img.naturalHeight,
          mime: file.type,
          dataUrl,
        });
      };
      img.onerror = () => reject(new Error('Could not decode image dimensions.'));
      img.src = dataUrl;
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export function NewAssessmentPage() {
  const { pushToast } = useToast();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [sourceMode, setSourceMode] = useState<'sample' | 'upload'>('sample');
  const [samples, setSamples] = useState<SamplePair[]>([]);
  const [loadingSamples, setLoadingSamples] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [disasterType, setDisasterType] = useState<DisasterType>('flood');
  const [locationLabel, setLocationLabel] = useState('');

  const [preFile, setPreFile] = useState<LocalImageMeta | null>(null);
  const [postFile, setPostFile] = useState<LocalImageMeta | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [useGeoBounds, setUseGeoBounds] = useState(false);
  const [boundsInput, setBoundsInput] = useState({ south: '', west: '', north: '', east: '' });
  const [thresholds, setThresholds] = useState<AssessmentThresholds>(DEFAULT_THRESHOLDS);

  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [result, setResult] = useState<Assessment | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoadingSamples(true);
      setLoadError(null);
      try {
        const res = await apiFetch<{ samples: SamplePair[] }>('/api/samples');
        setSamples(res.samples);
        if (res.samples.length > 0) {
          setSelectedSampleId(res.samples[0].id);
          setTitle(`${res.samples[0].name} — Quick Assessment`);
          setDisasterType(res.samples[0].disasterType);
        }
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Could not load sample pairs.');
      } finally {
        setLoadingSamples(false);
      }
    };
    void load();
  }, []);

  const selectedSample = samples.find((s) => s.id === selectedSampleId) ?? null;

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>, slot: 'pre' | 'post') => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileError(null);
    try {
      const meta = await readAndMeasureImage(file);
      if (slot === 'pre') setPreFile(meta);
      else setPostFile(meta);
      const other = slot === 'pre' ? postFile : preFile;
      if (other && (other.width !== meta.width || other.height !== meta.height)) {
        setFileError(
          `Dimension mismatch: pre (${slot === 'pre' ? `${meta.width}×${meta.height}` : `${other.width}×${other.height}`}) and post (${slot === 'post' ? `${meta.width}×${meta.height}` : `${other.width}×${other.height}`}) must match exactly.`,
        );
      }
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Invalid image file.');
    }
  };

  const canProceedToStep2 =
    sourceMode === 'sample'
      ? Boolean(selectedSample)
      : Boolean(
          preFile &&
            postFile &&
            preFile.width === postFile.width &&
            preFile.height === postFile.height &&
            !fileError,
        );

  const handleRunAnalysis = async () => {
    setAnalyzeError(null);
    if (!title.trim()) {
      setAnalyzeError('Provide a descriptive title for this assessment.');
      return;
    }

    let parsedBounds: { south: number; west: number; north: number; east: number } | null = null;
    if (useGeoBounds) {
      const south = Number(boundsInput.south);
      const west = Number(boundsInput.west);
      const north = Number(boundsInput.north);
      const east = Number(boundsInput.east);
      if (![south, west, north, east].every((n) => Number.isFinite(n)) || south >= north || west >= east) {
        setAnalyzeError('Enter valid real WGS84 bounds satisfying south < north and west < east, or turn off georeferencing.');
        return;
      }
      parsedBounds = { south, west, north, east };
    }

    setAnalyzing(true);
    try {
      const res = await apiFetch<{ assessment: Assessment }>('/api/assessments/predict', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          sampleId: sourceMode === 'sample' ? selectedSampleId : null,
          disasterType: sourceMode === 'sample' ? selectedSample?.disasterType ?? disasterType : disasterType,
          locationLabel: locationLabel.trim() || undefined,
          preImageDataUrl: sourceMode === 'upload' ? preFile?.dataUrl : undefined,
          postImageDataUrl: sourceMode === 'upload' ? postFile?.dataUrl : undefined,
          bounds: parsedBounds,
          thresholds,
        }),
      });
      setResult(res.assessment);
      setStep(3);
      pushToast({
        title: 'Assessment completed (Demo Mode)',
        description: `${res.assessment.summary.totalBuildings} building footprints analyzed.`,
        variant: 'success',
      });
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Prediction request failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  if (loadError) {
    return <ErrorState message={loadError} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[var(--accent)]">Three-Step Guided Workflow</p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-[var(--text-primary)]">
            New Damage Assessment
          </h1>
        </div>

        {/* Crisp 3-step indicator */}
        <ol className="flex items-center gap-3 text-xs">
          {[
            { num: 1, label: 'Choose Images' },
            { num: 2, label: 'Analyze' },
            { num: 3, label: 'Review' },
          ].map((s, idx) => {
            const done = step > s.num;
            const current = step === s.num;
            return (
              <li key={s.num} className="flex items-center gap-2">
                {idx > 0 && <span className="h-px w-5 bg-[var(--border-strong)]" aria-hidden="true" />}
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-semibold ${
                    current
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      : done
                        ? 'bg-emerald-500/20 text-emerald-500'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                  }`}
                >
                  {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : s.num}
                </span>
                <span
                  className={`whitespace-nowrap font-medium ${
                    current ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {s.label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <DemoModeNotice compact />

      {/* STEP 1: Choose Images */}
      {step === 1 && (
        <div className="space-y-5">
          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1">
            <button
              type="button"
              onClick={() => setSourceMode('sample')}
              className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                sourceMode === 'sample'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Bundled Sample Pairs
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('upload')}
              className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                sourceMode === 'upload'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Upload Pre / Post Pair
            </button>
          </div>

          {sourceMode === 'sample' ? (
            loadingSamples ? (
              <div className="grid gap-4 md:grid-cols-3">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-3">
                {samples.map((s) => {
                  const active = s.id === selectedSampleId;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setSelectedSampleId(s.id);
                        setTitle(`${s.name} — Quick Assessment`);
                        setDisasterType(s.disasterType);
                      }}
                      className={`group overflow-hidden rounded-xl border text-left transition-all ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--bg-surface)] ring-1 ring-[var(--accent)]/40'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="aspect-video overflow-hidden bg-[#060B16]">
                        <img
                          src={s.preImageUrl}
                          alt={s.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </div>
                      <div className="p-4">
                        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                          <span>{DISASTER_LABELS[s.disasterType]}</span>
                          <span className="font-mono tabular-nums">
                            {s.width}×{s.height} px
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
                          {s.name}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {s.description}
                        </p>
                        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                          <ScanLine className="h-3 w-3 text-[var(--accent)]" />
                          <span>Pixel workspace · {s.capturedPre} → {s.capturedPost}</span>
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : (
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                {(['pre', 'post'] as const).map((slot) => {
                  const file = slot === 'pre' ? preFile : postFile;
                  return (
                    <label
                      key={slot}
                      className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 text-center transition-colors hover:border-[var(--accent)] hover:bg-[var(--bg-elevated)]/40"
                    >
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={(e) => void handleUpload(e, slot)}
                      />
                      {file ? (
                        <div className="w-full space-y-3">
                          <img
                            src={file.dataUrl}
                            alt={`${slot} preview`}
                            className="mx-auto max-h-48 rounded-lg object-contain"
                          />
                          <div className="text-xs text-[var(--text-secondary)]">
                            <p className="font-semibold text-[var(--text-primary)]">{file.name}</p>
                            <p className="mt-0.5 font-mono tabular-nums">
                              {file.width}×{file.height} px · {(file.sizeBytes / 1024).toFixed(0)} KB
                            </p>
                          </div>
                        </div>
                      ) : (
                        <>
                          <ImagePlus className="h-8 w-8 text-[var(--accent)]" />
                          <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                            {slot === 'pre' ? 'Upload Pre-Disaster Image' : 'Upload Post-Disaster Image'}
                          </p>
                          <p className="mt-1 text-xs text-[var(--text-muted)]">
                            PNG, JPEG, or WebP · Max 10 MB · Matching pixel dimensions required
                          </p>
                        </>
                      )}
                    </label>
                  );
                })}
              </div>

              {fileError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 p-3.5 text-xs text-red-700 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{fileError}</span>
                </div>
              )}

              {preFile && postFile && !fileError && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    Validated matching dimensions: <span className="font-mono">{preFile.width}×{preFile.height} px</span>
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              disabled={!canProceedToStep2}
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              Continue to Thresholds
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Configure & Analyze */}
      {step === 2 && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 lg:col-span-7">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Assessment Metadata & Detection Thresholds
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="asm-title" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                  Assessment Title
                </label>
                <input
                  id="asm-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Harborfront Rapid Surge Triage"
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="asm-type" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                  Disaster Type
                </label>
                <select
                  id="asm-type"
                  value={disasterType}
                  onChange={(e) => setDisasterType(e.target.value as DisasterType)}
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                >
                  {Object.entries(DISASTER_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="asm-loc" className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                  Optional Area Label
                </label>
                <input
                  id="asm-loc"
                  type="text"
                  value={locationLabel}
                  onChange={(e) => setLocationLabel(e.target.value)}
                  placeholder="e.g., Sector 4 Survey AOI"
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-4 border-t border-[var(--border-subtle)] pt-5">
              <div>
                <div className="flex justify-between text-xs">
                  <label htmlFor="thr-det" className="font-semibold text-[var(--text-secondary)]">
                    Building Detection Confidence
                  </label>
                  <span className="font-mono tabular-nums text-[var(--text-primary)]">
                    {Math.round(thresholds.detectionConfidence * 100)}%
                  </span>
                </div>
                <input
                  id="thr-det"
                  type="range"
                  min={0.15}
                  max={0.9}
                  step={0.05}
                  value={thresholds.detectionConfidence}
                  onChange={(e) =>
                    setThresholds((t) => ({ ...t, detectionConfidence: Number(e.target.value) }))
                  }
                  className="mt-2 h-1.5 w-full cursor-pointer accent-[#36D6F5]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <label htmlFor="thr-dmg" className="font-semibold text-[var(--text-secondary)]">
                    Damage Classification Threshold
                  </label>
                  <span className="font-mono tabular-nums text-[var(--text-primary)]">
                    {Math.round(thresholds.damageConfidence * 100)}%
                  </span>
                </div>
                <input
                  id="thr-dmg"
                  type="range"
                  min={0.15}
                  max={0.85}
                  step={0.05}
                  value={thresholds.damageConfidence}
                  onChange={(e) =>
                    setThresholds((t) => ({ ...t, damageConfidence: Number(e.target.value) }))
                  }
                  className="mt-2 h-1.5 w-full cursor-pointer accent-[#36D6F5]"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="thr-area" className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Min Footprint (px²)
                  </label>
                  <input
                    id="thr-area"
                    type="number"
                    min={100}
                    max={5000}
                    step={50}
                    value={thresholds.minBuildingAreaPx}
                    onChange={(e) =>
                      setThresholds((t) => ({ ...t, minBuildingAreaPx: Number(e.target.value) || 450 }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-sm tabular-nums text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label htmlFor="thr-cols" className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Zone Grid Columns
                  </label>
                  <input
                    id="thr-cols"
                    type="number"
                    min={2}
                    max={8}
                    value={thresholds.gridCols}
                    onChange={(e) =>
                      setThresholds((t) => ({ ...t, gridCols: Math.min(8, Math.max(2, Number(e.target.value) || 4)) }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-sm tabular-nums text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label htmlFor="thr-rows" className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Zone Grid Rows
                  </label>
                  <input
                    id="thr-rows"
                    type="number"
                    min={2}
                    max={8}
                    value={thresholds.gridRows}
                    onChange={(e) =>
                      setThresholds((t) => ({ ...t, gridRows: Math.min(8, Math.max(2, Number(e.target.value) || 3)) }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-sm tabular-nums text-[var(--text-primary)]"
                  />
                </div>
              </div>
            </div>

            {/* Optional REAL georeference metadata */}
            <div className="border-t border-[var(--border-subtle)] pt-4">
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={useGeoBounds}
                  onChange={(e) => setUseGeoBounds(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#36D6F5]"
                />
                <Globe className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>I have real WGS84 georeferencing bounds for this imagery</span>
              </label>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                Leave unchecked to stay in honest image-pixel coordinates. Never enter guessed latitude or longitude.
              </p>

              {useGeoBounds && (
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {(['south', 'west', 'north', 'east'] as const).map((k) => (
                    <div key={k}>
                      <label className="block text-[11px] capitalize text-[var(--text-muted)]">
                        {k} (°)
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={boundsInput[k]}
                        onChange={(e) => setBoundsInput((b) => ({ ...b, [k]: e.target.value }))}
                        placeholder="0.0000"
                        className="mt-1 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 py-1 font-mono text-xs tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {analyzeError && (
              <div role="alert" className="rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                {analyzeError}
              </div>
            )}

            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <button
                type="button"
                disabled={analyzing}
                onClick={() => void handleRunAnalysis()}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-ink)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                {analyzing ? 'Analyzing Pair…' : 'Run Assessment'}
              </button>
            </div>
          </div>

          {/* Right Preview Summary */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Selected Pair Summary</h3>
            <div className="mt-3 overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[#060B16]">
              <img
                src={sourceMode === 'sample' ? selectedSample?.preImageUrl : preFile?.dataUrl}
                alt="Selected pre-disaster preview"
                referrerPolicy="no-referrer"
                className="aspect-video w-full object-cover"
              />
            </div>
            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-[var(--text-muted)]">Source</dt>
                <dd className="font-medium text-[var(--text-primary)]">
                  {sourceMode === 'sample' ? selectedSample?.name : preFile?.name}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-muted)]">Dimensions</dt>
                <dd className="font-mono tabular-nums text-[var(--text-primary)]">
                  {sourceMode === 'sample'
                    ? `${selectedSample?.width}×${selectedSample?.height} px`
                    : `${preFile?.width}×${preFile?.height} px`}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-muted)]">Coordinate Space</dt>
                <dd className="text-[var(--text-primary)]">
                  {useGeoBounds ? 'WGS84 (user bounds)' : 'Image-pixel coordinates'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-muted)]">Inference Mode</dt>
                <dd className="font-semibold text-orange-700 dark:text-[#FF9F43]">Demo Mode</dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* STEP 3: Review Results */}
      {step === 3 && result && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/8 px-4 py-3">
            <div className="flex items-center gap-2.5 text-sm">
              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
              <span className="font-semibold text-[var(--text-primary)]">{result.title}</span>
              <span className="text-[var(--text-secondary)]">
                · {result.summary.totalBuildings} buildings · Top sector: {result.summary.topZoneLabel}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setStep(1);
                }}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                New Assessment
              </button>
              <Link
                to="/reports"
                className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
              >
                Export Report
              </Link>
            </div>
          </div>

          <SatelliteWorkspace assessment={result} heightClass="h-[540px]" />
        </div>
      )}
    </div>
  );
}
