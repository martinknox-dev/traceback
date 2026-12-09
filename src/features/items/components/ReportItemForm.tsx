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
import { apiRequest } from '@/lib/apiClient';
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
        `Photo ready (${Math.round(compressed.byteLength / 1024)} KB).`,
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
      const data = await apiRequest<{
        analysis: VisionAnalysisResult;
        aiEngine: 'gemini' | 'fallback';
      }>('/api/items/analyze', {
        method: 'POST',
        body: JSON.stringify({
          type,
          description: description.trim(),
          imageDataUrl,
        }),
      });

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
          ? 'Gemini extracted item details.'
          : 'Extracted item details using offline fallback.',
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

    const parsedOccurredMs = Date.parse(occurredAt);
    const payloadCandidate = {
      type,
      title,
      description,
      category,
      zoneId,
      occurredAt: !Number.isNaN(parsedOccurredMs)
        ? new Date(parsedOccurredMs).toISOString()
        : '',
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
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        kicker="New Entry"
        title="Report an Item"
        description="Log a lost or found item. Private ownership clues on found items remain hidden on the server."
        className="border-b border-white/[0.08]"
      />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid gap-6 lg:grid-cols-12"
      >
        {/* Left Column: Mode + Photo Dropzone */}
        <div className="space-y-5 rounded-xl border border-white/[0.08] bg-[#111113] p-5 lg:col-span-5">
          <div className="space-y-2">
            <span
              id="entry-type-label"
              className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8A8A93]"
            >
              Entry Type
            </span>
            <div
              role="group"
              aria-labelledby="entry-type-label"
              className="grid grid-cols-2 rounded-lg border border-white/[0.08] bg-[#141417] p-1"
            >
              <button
                type="button"
                onClick={() => setType('LOST')}
                aria-pressed={type === 'LOST'}
                className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                  type === 'LOST'
                    ? 'bg-[#222226] text-[#F4F4F5]'
                    : 'text-[#8A8A93] hover:text-[#F4F4F5]'
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" aria-hidden="true" />
                Report Lost Item
              </button>
              <button
                type="button"
                onClick={() => setType('FOUND')}
                aria-pressed={type === 'FOUND'}
                className={`flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                  type === 'FOUND'
                    ? 'bg-[#222226] text-[#F4F4F5]'
                    : 'text-[#8A8A93] hover:text-[#F4F4F5]'
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" aria-hidden="true" />
                Report Found Item
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="item-photo-upload"
              className="block text-sm font-medium text-[#F4F4F5]"
            >
              Item Photo (optional)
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
              className={`relative flex flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center transition-colors ${
                dragActive
                  ? 'border-white/40 bg-[#18181B]'
                  : 'border-white/[0.14] bg-[#141417]'
              }`}
            >
              {imageDataUrl ? (
                <div className="w-full space-y-3">
                  <img
                    src={imageDataUrl}
                    alt="Uploaded item preview"
                    className="mx-auto max-h-48 rounded-lg border border-white/[0.08] object-contain"
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setImageDataUrl(undefined);
                      if (fileInputRef.current) {
                        fileInputRef.current.value = '';
                      }
                    }}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove photo
                  </Button>
                </div>
              ) : (
                <>
                  <UploadCloud
                    className="mb-2.5 h-7 w-7 text-[#A1A1AA]"
                    aria-hidden="true"
                  />
                  <p className="text-xs text-[#F4F4F5]">
                    Drag &amp; drop a JPEG, PNG, or WebP photo
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[#8A8A93]">
                    Max 550 KB stored · Auto-resized to 1024px
                  </p>
                  <input
                    ref={fileInputRef}
                    id="item-photo-upload"
                    type="file"
                    tabIndex={-1}
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleFileSelect(e.target.files?.[0])}
                    className="sr-only"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="mt-3.5"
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
            className="w-full"
            onClick={() => void handleAnalyzeWithVision()}
            disabled={analyzing}
          >
            {analyzing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            {analyzing ? 'Extracting Details...' : 'Extract Details with Gemini'}
          </Button>
        </div>

        {/* Right Column: Structured Fields */}
        <div className="space-y-4 rounded-xl border border-white/[0.08] bg-[#111113] p-5 lg:col-span-7">
          <FormErrorAlert id="report-form-error" message={formError} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="item-title"
                className="block text-sm font-medium text-[#F4F4F5]"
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
                <p id="item-title-error" className="text-xs text-[#F87171]">
                  {fieldErrors.title}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="item-category"
                className="block text-sm font-medium text-[#F4F4F5]"
              >
                Category
              </label>
              <Select
                value={category}
                onValueChange={(val) => setCategory(val as ItemCategory)}
              >
                <SelectTrigger
                  id="item-category"
                  aria-invalid={Boolean(fieldErrors.category)}
                  aria-describedby={
                    fieldErrors.category ? 'item-category-error' : undefined
                  }
                >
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
              {fieldErrors.category ? (
                <p id="item-category-error" className="text-xs text-[#F87171]">
                  {fieldErrors.category}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="item-zone"
                className="block text-sm font-medium text-[#F4F4F5]"
              >
                Campus Zone
              </label>
              <Select value={zoneId} onValueChange={setZoneId}>
                <SelectTrigger
                  id="item-zone"
                  aria-invalid={Boolean(fieldErrors.zoneId)}
                  aria-describedby={
                    fieldErrors.zoneId ? 'item-zone-error' : undefined
                  }
                >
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
              {fieldErrors.zoneId ? (
                <p id="item-zone-error" className="text-xs text-[#F87171]">
                  {fieldErrors.zoneId}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="item-occurred-at"
                className="block text-sm font-medium text-[#F4F4F5]"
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
                <p id="item-occurred-error" className="text-xs text-[#F87171]">
                  {fieldErrors.occurredAt}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="item-brand"
                className="block text-sm font-medium text-[#F4F4F5]"
              >
                Brand or Model
              </label>
              <Input
                id="item-brand"
                value={brandOrModel}
                onChange={(e) => setBrandOrModel(e.target.value)}
                placeholder="e.g. SoundCore, Anker, HydroFlask"
                aria-invalid={Boolean(fieldErrors.brandOrModel)}
                aria-describedby={
                  fieldErrors.brandOrModel ? 'item-brand-error' : undefined
                }
              />
              {fieldErrors.brandOrModel ? (
                <p id="item-brand-error" className="text-xs text-[#F87171]">
                  {fieldErrors.brandOrModel}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="item-colors"
                className="block text-sm font-medium text-[#F4F4F5]"
              >
                Primary Colors
              </label>
              <Input
                id="item-colors"
                value={colorsInput}
                onChange={(e) => setColorsInput(e.target.value)}
                placeholder="e.g. black, silver"
                aria-invalid={Boolean(fieldErrors.primaryColors)}
                aria-describedby={
                  fieldErrors.primaryColors ? 'item-colors-error' : undefined
                }
              />
              {fieldErrors.primaryColors ? (
                <p id="item-colors-error" className="text-xs text-[#F87171]">
                  {fieldErrors.primaryColors}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="item-tags"
                className="block text-sm font-medium text-[#F4F4F5]"
              >
                Keywords
              </label>
              <Input
                id="item-tags"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="e.g. earbuds, usb-c, wireless"
                aria-invalid={Boolean(fieldErrors.semanticTags)}
                aria-describedby={
                  fieldErrors.semanticTags ? 'item-tags-error' : undefined
                }
              />
              {fieldErrors.semanticTags ? (
                <p id="item-tags-error" className="text-xs text-[#F87171]">
                  {fieldErrors.semanticTags}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="item-description"
                className="block text-sm font-medium text-[#F4F4F5]"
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
                <p id="item-description-error" className="text-xs text-[#F87171]">
                  {fieldErrors.description}
                </p>
              ) : null}
            </div>

            {type === 'FOUND' ? (
              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="item-hidden-clues"
                    className="block text-sm font-medium text-[#F4F4F5]"
                  >
                    Private Ownership Clues (one per line)
                  </label>
                  <Badge variant="emerald">Private · Server-Only</Badge>
                </div>
                <Textarea
                  id="item-hidden-clues"
                  value={hiddenCluesInput}
                  onChange={(e) => setHiddenCluesInput(e.target.value)}
                  placeholder="e.g. Red dot sticker inside lid hinge&#10;Small scratch near USB-C port"
                  aria-invalid={Boolean(fieldErrors.hiddenAttributes)}
                  aria-describedby={
                    fieldErrors.hiddenAttributes
                      ? 'item-hidden-clues-error'
                      : 'item-hidden-clues-help'
                  }
                />
                {fieldErrors.hiddenAttributes ? (
                  <p
                    id="item-hidden-clues-error"
                    className="text-xs text-[#F87171]"
                  >
                    {fieldErrors.hiddenAttributes}
                  </p>
                ) : null}
                <p
                  id="item-hidden-clues-help"
                  className="text-xs text-[#8A8A93]"
                >
                  Never displayed publicly. Used only to verify the true owner during claims.
                </p>
              </div>
            ) : null}

            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="item-contact"
                className="block text-sm font-medium text-[#F4F4F5]"
              >
                Campus Contact Email (private)
              </label>
              <Input
                id="item-contact"
                value={contactHint}
                onChange={(e) => setContactHint(e.target.value)}
                placeholder="e.g. alex.m@campus.edu"
                aria-invalid={Boolean(fieldErrors.contactHint)}
                aria-describedby={
                  fieldErrors.contactHint ? 'item-contact-error' : undefined
                }
              />
              {fieldErrors.contactHint ? (
                <p id="item-contact-error" className="text-xs text-[#F87171]">
                  {fieldErrors.contactHint}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex justify-end border-t border-white/[0.08] pt-4">
            <Button type="submit" size="lg" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Submitting &amp; Scanning Matches...
                </>
              ) : (
                'Submit Report'
              )}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
