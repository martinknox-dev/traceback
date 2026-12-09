'use client';

import { useRef, useState } from 'react';
import { Loader2, Sparkles, UploadCloud, X } from 'lucide-react';
import { toast } from 'sonner';
import { FormErrorAlert } from '@/components/shared/FormErrorAlert';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  type CreateItemRequest,
  CreateItemRequestSchema,
  type ItemCategory,
  type ItemType,
  type VisionAnalysisResult,
} from '@/features/items/schemas';
import { compressImageFile } from '@/features/items/utils/imageCompress';
import { CAMPUS_ZONES } from '@/lib/campusZones';
import { toLocalDateTimeInput } from '@/lib/dateUtils';
import { getErrorMessage } from '@/lib/utils';

const CATEGORIES: Array<{ value: ItemCategory; label: string }> = [
  { value: 'ELECTRONICS', label: 'Electronics & Chargers' },
  { value: 'ID_CARDS', label: 'ID Cards & Badges' },
  { value: 'ACCESSORIES', label: 'Wallets & Accessories' },
  { value: 'BAGS', label: 'Bags & Backpacks' },
  { value: 'BOTTLES', label: 'Bottles & Flasks' },
  { value: 'STATIONERY', label: 'Stationery & Pouches' },
  { value: 'KEYS', label: 'Keys & Fobs' },
  { value: 'OTHER', label: 'Other Campus Items' },
];

interface ReportItemFormProps {
  onSubmitItem: (payload: CreateItemRequest) => Promise<unknown>;
  onSuccessNavigate: () => void;
}

export function ReportItemForm({
  onSubmitItem,
  onSuccessNavigate,
}: ReportItemFormProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [type, setType] = useState<ItemType>('LOST');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ItemCategory>('ELECTRONICS');
  const [zoneId, setZoneId] = useState<string>(CAMPUS_ZONES[0]!.id);
  const [occurredAt, setOccurredAt] = useState<string>(() =>
    toLocalDateTimeInput(new Date()),
  );
  const [brandOrModel, setBrandOrModel] = useState('');
  const [colorsInput, setColorsInput] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [hiddenCluesInput, setHiddenCluesInput] = useState('');
  const [contactHint, setContactHint] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>();
  const [dragActive, setDragActive] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleFileSelect(file: File | undefined) {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setImageDataUrl(compressed.dataUrl);
      toast.success(
        `Photo optimized (${Math.round(compressed.byteLength / 1024)} KB) for Gemini Vision.`,
      );
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function handleAnalyzeWithVision() {
    if (!imageDataUrl && description.trim().length < 5) {
      toast.error('Upload a photo or enter a brief description first.');
      return;
    }

    setAnalyzing(true);
    setFormError(null);
    try {
      const res = await fetch('/api/items/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          description: description.trim(),
          imageDataUrl,
        }),
      });
      const data = (await res.json()) as {
        analysis?: VisionAnalysisResult;
        aiEngine?: 'gemini' | 'fallback';
        error?: string;
      };
      if (!res.ok || !data.analysis) {
        throw new Error(data.error || 'Vision analysis failed.');
      }

      const a = data.analysis;
      if (!title.trim()) setTitle(a.title);
      setCategory(a.category);
      if (a.brandOrModel && a.brandOrModel !== 'Unknown') {
        setBrandOrModel(a.brandOrModel);
      }
      if (a.primaryColors.length > 0) {
        setColorsInput(a.primaryColors.join(', '));
      }
      if (a.semanticTags.length > 0) {
        setTagsInput(a.semanticTags.join(', '));
      }
      if (type === 'FOUND' && a.hiddenAttributes.length > 0) {
        setHiddenCluesInput(a.hiddenAttributes.join('\n'));
      }
      if (!description.trim()) {
        setDescription(a.publicSummary);
      }

      toast.success(
        data.aiEngine === 'gemini'
          ? 'Gemini Vision populated item attributes.'
          : 'Deterministic intake extracted attributes from your description.',
      );
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const payloadCandidate = {
      type,
      title,
      description,
      category,
      zoneId,
      occurredAt: new Date(occurredAt).toISOString(),
      primaryColors: colorsInput
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      brandOrModel: brandOrModel.trim() || 'Unknown',
      semanticTags: tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      hiddenAttributes: hiddenCluesInput
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      contactHint: contactHint.trim() || 'Campus Portal User',
      imageDataUrl,
    };

    const parsed = CreateItemRequestSchema.safeParse(payloadCandidate);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      setFormError('Please review the highlighted fields before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitItem(parsed.data);
      onSuccessNavigate();
    } catch (error) {
      const message = getErrorMessage(error);
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Report a Lost or Found Item"
        description="Intake & Vision Agent extracts searchable attributes while locking private verification clues server-side."
      />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid gap-6 lg:grid-cols-12"
      >
        {/* Left Column: Photo + Vision Auto-Fill */}
        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/75 p-5 lg:col-span-5">
          <div className="space-y-2">
            <span className="text-sm font-medium text-slate-100">
              Report Type
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType('LOST')}
                aria-pressed={type === 'LOST'}
                className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                  type === 'LOST'
                    ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                    : 'border-slate-700 bg-slate-950 text-slate-300 hover:text-white'
                }`}
              >
                I Lost an Item
              </button>
              <button
                type="button"
                onClick={() => setType('FOUND')}
                aria-pressed={type === 'FOUND'}
                className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                  type === 'FOUND'
                    ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-700 bg-slate-950 text-slate-300 hover:text-white'
                }`}
              >
                I Found an Item
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="item-photo-upload"
              className="block text-sm font-medium text-slate-100"
            >
              Item Photo (optional, max 4 MB)
            </label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                void handleFileSelect(e.dataTransfer.files[0]);
              }}
              className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                dragActive
                  ? 'border-indigo-400 bg-indigo-950/30'
                  : 'border-slate-700 bg-slate-950/70'
              }`}
            >
              {imageDataUrl ? (
                <div className="w-full space-y-3">
                  <img
                    src={imageDataUrl}
                    alt="Uploaded item preview"
                    className="mx-auto max-h-48 rounded-lg border border-slate-700 object-contain"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setImageDataUrl(undefined)}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove photo
                  </Button>
                </div>
              ) : (
                <>
                  <UploadCloud
                    className="mb-2 h-8 w-8 text-indigo-300"
                    aria-hidden="true"
                  />
                  <p className="text-xs text-slate-200">
                    Drag & drop a JPEG, PNG, or WebP photo here
                  </p>
                  <p className="mt-1 text-[11px] text-slate-300">
                    Automatically resized to 1024px before upload
                  </p>
                  <input
                    ref={fileInputRef}
                    id="item-photo-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleFileSelect(e.target.files?.[0])}
                    className="sr-only"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="mt-3"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Choose Photo
                  </Button>
                </>
              )}
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full border-indigo-500/50 text-indigo-200 hover:bg-indigo-950/50"
            onClick={() => void handleAnalyzeWithVision()}
            disabled={analyzing}
          >
            {analyzing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            {analyzing ? 'Analyzing with Gemini...' : 'Analyze with Gemini Vision'}
          </Button>
        </div>

        {/* Right Column: Structured Fields */}
        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/75 p-5 lg:col-span-7">
          <FormErrorAlert id="report-form-error" message={formError} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="item-title"
                className="block text-sm font-medium text-slate-100"
              >
                Item Title
              </label>
              <Input
                id="item-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Matte Black Wireless Earbuds Case"
                aria-invalid={Boolean(fieldErrors.title)}
                aria-describedby={fieldErrors.title ? 'item-title-error' : undefined}
              />
              {fieldErrors.title ? (
                <p id="item-title-error" className="text-xs text-rose-300">
                  {fieldErrors.title}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="item-category"
                className="block text-sm font-medium text-slate-100"
              >
                Category
              </label>
              <Select
                value={category}
                onValueChange={(val) => setCategory(val as ItemCategory)}
              >
                <SelectTrigger id="item-category">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="item-zone"
                className="block text-sm font-medium text-slate-100"
              >
                Campus Zone
              </label>
              <Select value={zoneId} onValueChange={setZoneId}>
                <SelectTrigger id="item-zone">
                  <SelectValue placeholder="Select campus zone" />
                </SelectTrigger>
                <SelectContent>
                  {CAMPUS_ZONES.map((zone) => (
                    <SelectItem key={zone.id} value={zone.id}>
                      {zone.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="item-occurred-at"
                className="block text-sm font-medium text-slate-100"
              >
                {type === 'LOST' ? 'When Last Seen' : 'When Found'}
              </label>
              <Input
                id="item-occurred-at"
                type="datetime-local"
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
                aria-invalid={Boolean(fieldErrors.occurredAt)}
                aria-describedby={
                  fieldErrors.occurredAt ? 'item-occurred-error' : undefined
                }
              />
              {fieldErrors.occurredAt ? (
                <p id="item-occurred-error" className="text-xs text-rose-300">
                  {fieldErrors.occurredAt}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="item-brand"
                className="block text-sm font-medium text-slate-100"
              >
                Brand or Model
              </label>
              <Input
                id="item-brand"
                value={brandOrModel}
                onChange={(e) => setBrandOrModel(e.target.value)}
                placeholder="e.g. SoundCore, Anker, HydroFlask"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="item-colors"
                className="block text-sm font-medium text-slate-100"
              >
                Primary Colors (comma-separated)
              </label>
              <Input
                id="item-colors"
                value={colorsInput}
                onChange={(e) => setColorsInput(e.target.value)}
                placeholder="e.g. black, silver"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="item-tags"
                className="block text-sm font-medium text-slate-100"
              >
                Semantic Tags
              </label>
              <Input
                id="item-tags"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="e.g. earbuds, usb-c, wireless"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="item-description"
                className="block text-sm font-medium text-slate-100"
              >
                Description
              </label>
              <Textarea
                id="item-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe where it was seen, outer appearance, and context..."
                aria-invalid={Boolean(fieldErrors.description)}
                aria-describedby={
                  fieldErrors.description ? 'item-description-error' : undefined
                }
              />
              {fieldErrors.description ? (
                <p id="item-description-error" className="text-xs text-rose-300">
                  {fieldErrors.description}
                </p>
              ) : null}
            </div>

            {type === 'FOUND' ? (
              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="item-hidden-clues"
                    className="block text-sm font-medium text-slate-100"
                  >
                    Private Verification Clues (one per line)
                  </label>
                  <Badge variant="emerald">Server-Only · Never Public</Badge>
                </div>
                <Textarea
                  id="item-hidden-clues"
                  value={hiddenCluesInput}
                  onChange={(e) => setHiddenCluesInput(e.target.value)}
                  placeholder="e.g. Red dot sticker inside lid hinge&#10;Small scratch near USB-C port"
                />
                <p className="text-xs text-slate-300">
                  Used strictly by the Ownership Verification Agent to screen claimants. Stripped from all public API responses.
                </p>
              </div>
            ) : null}

            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="item-contact"
                className="block text-sm font-medium text-slate-100"
              >
                Campus Contact Reference (private, never shown publicly)
              </label>
              <Input
                id="item-contact"
                value={contactHint}
                onChange={(e) => setContactHint(e.target.value)}
                placeholder="e.g. alex.m@campus.edu"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" size="lg" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Running Intake & Matching Pipeline...
                </>
              ) : (
                'Submit Report & Run Matching Detective'
              )}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
