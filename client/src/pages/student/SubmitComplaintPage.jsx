import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  UploadCloud,
  CheckCircle2,
  X,
  FilePlus2,
  SearchCheck,
  ShieldAlert,
  AlertTriangle,
  ThumbsUp,
  ExternalLink,
  Sparkles,
  Loader2,
  Check,
  Info,
  Droplets,
  CalendarClock,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { PriorityBadge, StatusBadge } from '../../components/common/StatusBadge';
import {
  aiApi,
  categoryApi,
  complaintApi,
  publicApi,
  waterStationApi,
} from '../../services/api';
import { useToast } from '../../context/ToastContext';
import {
  COLLEGE_BUILDINGS,
  COLLEGE_FLOORS,
  COMPLAINT_PRIORITIES,
  DEFAULT_WATER_CATEGORY_MAP,
  formatDateTime,
} from '../../utils/formatters';

const FALLBACK_CATEGORY_LIST = Object.entries(DEFAULT_WATER_CATEGORY_MAP).map(
  ([name, subs]) => ({
    name,
    subcategories: subs.map((s) => ({ name: s })),
  })
);

export default function SubmitComplaintPage() {
  const toast = useToast();
  const [departments, setDepartments] = useState([]);
  const [categories, setCategories] = useState(FALLBACK_CATEGORY_LIST);
  const [stations, setStations] = useState([]);
  const [allowAnonymous, setAllowAnonymous] = useState(true);
  const [currentTime, setCurrentTime] = useState(() => new Date());

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: FALLBACK_CATEGORY_LIST[0].name,
    subcategory: FALLBACK_CATEGORY_LIST[0].subcategories[0].name,
    department: '',
    waterStation: '',
    waterStationCode: '',
    building: '',
    floor: '',
    location: '',
    priority: 'Medium',
    isAnonymous: false,
  });

  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [createdComplaint, setCreatedComplaint] = useState(null);
  const [duplicateMatch, setDuplicateMatch] = useState(null);
  const [supportedComplaint, setSupportedComplaint] = useState(null);

  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState(null);
  const [aiError, setAiError] = useState('');
  const [touchedCategory, setTouchedCategory] = useState(false);
  const [touchedSubcategory, setTouchedSubcategory] = useState(false);
  const [touchedPriority, setTouchedPriority] = useState(false);
  const aiRequestSeq = useRef(0);

  useEffect(() => {
    const clock = setInterval(() => setCurrentTime(new Date()), 30000);

    publicApi
      .getDepartments()
      .then((d) => {
        const list = d.departments || [];
        setDepartments(list);
        if (list.length > 0) {
          setForm((prev) => ({ ...prev, department: prev.department || list[0]._id }));
        }
      })
      .catch(() => {});

    categoryApi
      .getActive()
      .then((d) => {
        const list = d.categories || [];
        if (list.length > 0) {
          setCategories(list);
          setForm((prev) => {
            const matched = list.find((c) => c.name === prev.category) || list[0];
            const firstSub = matched.subcategories?.[0]?.name || '';
            return {
              ...prev,
              category: matched.name,
              subcategory: firstSub,
            };
          });
        }
      })
      .catch(() => {});

    waterStationApi
      .getAll({ activeOnly: 'true' })
      .then((d) => setStations(d.stations || []))
      .catch(() => {});

    publicApi
      .getSettings()
      .then((s) => {
        setAllowAnonymous(s.allowAnonymousComplaints !== false);
      })
      .catch(() => {});

    return () => clearInterval(clock);
  }, []);

  const currentSubcategories = useMemo(() => {
    const catObj = categories.find((c) => c.name === form.category);
    return (catObj?.subcategories || []).map((s) => (typeof s === 'string' ? s : s.name));
  }, [categories, form.category]);

  const stationsForBuilding = useMemo(() => {
    if (!form.building) return [];
    return stations.filter((s) => s.building === form.building);
  }, [stations, form.building]);

  const handleBuildingChange = (newBuilding) => {
    setForm((prev) => ({
      ...prev,
      building: newBuilding,
      floor: prev.floor || (newBuilding ? COLLEGE_FLOORS[0] : ''),
      waterStation: '',
      waterStationCode: '',
      location: '',
    }));
  };

  const handleStationChange = (stationId) => {
    if (!stationId) {
      setForm((prev) => ({ ...prev, waterStation: '', waterStationCode: '' }));
      return;
    }
    const st = stations.find((s) => s._id === stationId);
    if (st) {
      setForm((prev) => ({
        ...prev,
        waterStation: st._id,
        waterStationCode: st.stationId,
        building: st.building || prev.building,
        floor: st.floor || prev.floor,
        location: st.locationDescription || prev.location,
      }));
    }
  };

  const handleCategoryChange = (newCategory) => {
    setTouchedCategory(true);
    setTouchedSubcategory(false);
    const catObj = categories.find((c) => c.name === newCategory);
    const subs = (catObj?.subcategories || []).map((s) => (typeof s === 'string' ? s : s.name));
    setForm((prev) => ({
      ...prev,
      category: newCategory,
      subcategory: subs[0] || '',
    }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.type)) {
      toast.error('Please upload a JPG, PNG, WEBP, or GIF image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be under 5 MB.');
      return;
    }
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const removeImage = () => {
    setImageFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
  };

  const runAiAnalysis = async ({ silent = false } = {}) => {
    const titleTrimmed = form.title.trim();
    const descTrimmed = form.description.trim();
    if (titleTrimmed.length < 4 && descTrimmed.length < 10) {
      if (!silent) {
        toast.info('Enter a complaint title or description first so AI can analyse it.');
      }
      return;
    }

    const seq = ++aiRequestSeq.current;
    setAiAnalyzing(true);
    setAiError('');
    try {
      const data = await aiApi.analyze({
        title: titleTrimmed,
        description: descTrimmed,
        building: form.building.trim(),
        floor: form.floor.trim(),
        waterStationCode: form.waterStationCode.trim(),
        location: form.location.trim(),
        category: touchedCategory ? form.category : '',
        subcategory: touchedSubcategory ? form.subcategory : '',
      });
      if (seq !== aiRequestSeq.current) return;
      setAiResult(data);

      if (data.aiAvailable) {
        const predCat = data.classification?.predictedCategory;
        const predSub = data.classification?.predictedSubcategory;
        const predPri = data.priority?.predictedPriority;

        setForm((prev) => {
          const catExists = categories.find((c) => c.name === predCat);
          const nextCat = !touchedCategory && catExists ? predCat : prev.category;
          const catObj = categories.find((c) => c.name === nextCat);
          const allowedSubs = (catObj?.subcategories || []).map((s) =>
            typeof s === 'string' ? s : s.name
          );
          const nextSub =
            !touchedSubcategory && predSub && allowedSubs.includes(predSub)
              ? predSub
              : !touchedSubcategory && nextCat !== prev.category
                ? allowedSubs[0] || ''
                : prev.subcategory;

          const nextPri =
            !touchedPriority && predPri && COMPLAINT_PRIORITIES.includes(predPri)
              ? predPri
              : prev.priority;

          return {
            ...prev,
            category: nextCat,
            subcategory: nextSub,
            priority: nextPri,
          };
        });
      }
    } catch (err) {
      if (seq !== aiRequestSeq.current) return;
      setAiError(err.message || 'Could not reach AI analysis endpoint.');
    } finally {
      if (seq === aiRequestSeq.current) {
        setAiAnalyzing(false);
      }
    }
  };

  useEffect(() => {
    const titleTrimmed = form.title.trim();
    const descTrimmed = form.description.trim();
    if (titleTrimmed.length < 5 && descTrimmed.length < 15) {
      return undefined;
    }
    const timer = setTimeout(() => {
      runAiAnalysis({ silent: true });
    }, 750);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.title, form.description, form.building, form.floor, form.location, form.waterStationCode]);

  const submitComplaintRequest = async (forceSubmit = false) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title.trim());
      fd.append('description', form.description.trim());
      fd.append('category', form.category);
      fd.append('subcategory', form.subcategory || '');
      fd.append('department', form.department);
      fd.append('building', form.building.trim());
      fd.append('floor', form.floor.trim());
      if (form.waterStation) fd.append('waterStation', form.waterStation);
      if (form.waterStationCode) fd.append('waterStationCode', form.waterStationCode);
      fd.append(
        'location',
        form.location.trim() ||
          [form.building.trim(), form.floor.trim()].filter(Boolean).join(', ')
      );
      fd.append('priority', form.priority);
      fd.append('isAnonymous', allowAnonymous && form.isAnonymous ? 'true' : 'false');
      if (forceSubmit) {
        fd.append('forceSubmit', 'true');
      }
      if (imageFile) {
        fd.append('evidenceImage', imageFile);
      }

      const res = await complaintApi.create(fd);
      setDuplicateMatch(null);
      setCreatedComplaint(res.complaint);
      toast.success(`Water complaint registered! ID: ${res.complaint.complaintId}`);
    } catch (err) {
      if (err.status === 409 && err.data?.duplicateDetected) {
        setDuplicateMatch({
          message: err.data.message,
          similarityScore: err.data.similarityScore,
          existing: err.data.existingComplaint,
        });
        toast.info('A similar water complaint already exists. Please review before submitting.');
      } else {
        toast.error(err.message);
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;
    if (form.title.trim().length < 5) {
      toast.error('Complaint title must be at least 5 characters.');
      return;
    }
    if (form.description.trim().length < 15) {
      toast.error('Please provide a clear description (at least 15 characters).');
      return;
    }
    if (!form.building.trim()) {
      toast.error('Please enter the college building name.');
      return;
    }
    if (!form.location.trim()) {
      toast.error('Please specify the exact water station location.');
      return;
    }
    setDuplicateMatch(null);
    await submitComplaintRequest(false);
  };

  const handleSupportSpecific = async (targetComplaintId) => {
    if (!targetComplaintId || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const res = await complaintApi.support(targetComplaintId, {
        title: form.title.trim() || 'Supporting water report',
        description: form.description.trim() || 'Reported the same drinking water issue.',
      });
      toast.success(res.message);
      setSupportedComplaint(res.complaint);
      setDuplicateMatch(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSupportExisting = () => {
    if (duplicateMatch?.existing?._id) {
      handleSupportSpecific(duplicateMatch.existing._id);
    }
  };

  const resetForm = () => {
    const firstCat = categories[0] || FALLBACK_CATEGORY_LIST[0];
    const firstSub = firstCat?.subcategories?.[0]?.name || '';
    setCreatedComplaint(null);
    setDuplicateMatch(null);
    setSupportedComplaint(null);
    setAiResult(null);
    setAiError('');
    setTouchedCategory(false);
    setTouchedSubcategory(false);
    setTouchedPriority(false);
    setForm((prev) => ({
      ...prev,
      title: '',
      description: '',
      category: firstCat.name,
      subcategory: firstSub,
      waterStation: '',
      waterStationCode: '',
      building: '',
      floor: '',
      location: '',
      priority: 'Medium',
      isAnonymous: false,
    }));
    removeImage();
  };

  return (
    <DashboardLayout
      title="Report Drinking Water Issue"
      subtitle="Submit a campus drinking water complaint with AI categorization & station mapping"
    >
      {supportedComplaint ? (
        <div className="max-w-xl mx-auto card p-8 text-center space-y-5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-teal-50 border border-teal-200 text-teal-600">
            <ThumbsUp className="h-8 w-8" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-teal-600">
              Report Linked to Existing Water Complaint
            </p>
            <h2 className="mt-1 text-2xl font-display font-bold text-navy-900">
              {supportedComplaint.complaintId}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Your report has been added to{' '}
              <span className="font-semibold">{supportedComplaint.title}</span> (Total supporting
              reports: <span className="font-bold">{supportedComplaint.supportingCount}</span>).
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to={`/student/track?id=${supportedComplaint.complaintId}`}
              className="btn-primary"
            >
              <SearchCheck className="h-4 w-4" /> Track Existing Complaint
            </Link>
            <button onClick={resetForm} className="btn-secondary">
              <FilePlus2 className="h-4 w-4" /> Submit Another
            </button>
          </div>
        </div>
      ) : createdComplaint ? (
        <div className="max-w-xl mx-auto card p-8 text-center space-y-5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-teal-50 border border-teal-200 text-teal-600">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-teal-600">
              Drinking Water Complaint Registered
            </p>
            <h2 className="mt-1 text-2xl font-display font-bold text-navy-900">
              {createdComplaint.complaintId}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Your complaint <span className="font-semibold">{createdComplaint.title}</span> under{' '}
              <span className="font-semibold">
                {createdComplaint.category}
                {createdComplaint.subcategory ? ` → ${createdComplaint.subcategory}` : ''}
              </span>{' '}
              has been saved. Use the tracking ID above anytime to follow progress.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to={`/student/track?id=${createdComplaint.complaintId}`}
              className="btn-primary"
            >
              <SearchCheck className="h-4 w-4" /> Track This Complaint
            </Link>
            <button onClick={resetForm} className="btn-secondary">
              <FilePlus2 className="h-4 w-4" /> Submit Another
            </button>
          </div>
        </div>
      ) : (
        <div className="max-w-3xl mx-auto space-y-5">
          {duplicateMatch && (
            <div className="card border-amber-300 bg-amber-50/70 p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-display font-bold text-navy-900">
                      {duplicateMatch.message || 'A similar complaint has already been registered.'}
                    </h3>
                    {duplicateMatch.similarityScore && (
                      <span className="rounded-full bg-amber-200/80 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                        {Math.round(duplicateMatch.similarityScore * 100)}% Match
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Review the existing drinking water ticket below. You can view it, add your
                    support (+1), or submit separately if your station or issue is different.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-amber-200 bg-white p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-navy-900 bg-navy-50 px-2 py-0.5 rounded">
                    {duplicateMatch.existing.complaintId}
                  </span>
                  <StatusBadge status={duplicateMatch.existing.status} />
                </div>
                <p className="text-sm font-bold text-navy-900">
                  {duplicateMatch.existing.title}
                </p>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                  <span>Location: {duplicateMatch.existing.location}</span>
                  <span>Submitted: {formatDateTime(duplicateMatch.existing.createdAt)}</span>
                  <span>Reports: {duplicateMatch.existing.supportingCount || 1}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  to={`/student/track?id=${duplicateMatch.existing.complaintId}`}
                  className="btn-primary text-xs py-2"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> View Existing Complaint
                </Link>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSupportExisting}
                  className="btn-navy text-xs py-2"
                >
                  <ThumbsUp className="h-3.5 w-3.5" /> Same Issue (+1 Support)
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => submitComplaintRequest(true)}
                  className="btn-secondary text-xs py-2"
                >
                  Submit Separate Complaint Anyway
                </button>
              </div>
            </div>
          )}

          <div className="card p-6 sm:p-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-100 bg-teal-50/50 px-4 py-2.5 text-xs text-navy-900">
              <span className="inline-flex items-center gap-2 font-semibold">
                <Droplets className="h-4 w-4 text-teal-600" />
                Drinking Water Complaint Registration Form
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <CalendarClock className="h-3.5 w-3.5 text-teal-700" />
                {formatDateTime(currentTime)}
              </span>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="label-text" htmlFor="c-title">
                  Complaint Title *
                </label>
                <input
                  id="c-title"
                  type="text"
                  required
                  className="input-field"
                  placeholder="e.g., Yellowish water coming from Central Library drinking tap"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>

              <div>
                <label className="label-text" htmlFor="c-desc">
                  Complaint Description *
                </label>
                <textarea
                  id="c-desc"
                  rows={4}
                  required
                  className="input-field resize-y"
                  placeholder="Describe the drinking water issue clearly (e.g., water quality, smell, leakage, empty dispenser, purifier error)..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              {/* Mandatory College Building Selection & Station Details */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-navy-900">
                    Campus Building &amp; Water Station Location
                  </p>
                  <span className="text-[11px] text-slate-500">
                    Select one of the 7 campus buildings first
                  </span>
                </div>

                <div>
                  <label className="label-text" htmlFor="c-building">
                    Building Location *
                  </label>
                  <select
                    id="c-building"
                    required
                    className="input-field bg-white"
                    value={form.building}
                    onChange={(e) => handleBuildingChange(e.target.value)}
                  >
                    <option value="">-- Select College Building --</option>
                    {COLLEGE_BUILDINGS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                {form.building ? (
                  <div className="space-y-4 pt-1 border-t border-slate-200/80">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="label-text" htmlFor="c-floor">
                          Floor *
                        </label>
                        <select
                          id="c-floor"
                          required
                          className="input-field bg-white"
                          value={form.floor}
                          onChange={(e) => setForm({ ...form, floor: e.target.value })}
                        >
                          <option value="">-- Select Floor --</option>
                          {COLLEGE_FLOORS.map((fl) => (
                            <option key={fl} value={fl}>
                              {fl}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="label-text" htmlFor="c-station-code">
                          Water Station Number (If Available)
                        </label>
                        <input
                          id="c-station-code"
                          type="text"
                          className="input-field bg-white uppercase"
                          placeholder="e.g., WS-SJ1-GF"
                          value={form.waterStationCode}
                          onChange={(e) =>
                            setForm({ ...form, waterStationCode: e.target.value.toUpperCase() })
                          }
                        />
                      </div>
                    </div>

                    {stationsForBuilding.length > 0 && (
                      <div>
                        <label className="label-text" htmlFor="c-station">
                          Registered Water Station in {form.building} (Quick Select)
                        </label>
                        <select
                          id="c-station"
                          className="input-field bg-white"
                          value={form.waterStation}
                          onChange={(e) => handleStationChange(e.target.value)}
                        >
                          <option value="">
                            -- Pick a registered station or enter location below --
                          </option>
                          {stationsForBuilding.map((s) => (
                            <option key={s._id} value={s._id}>
                              {s.stationId} — {s.floor} ({s.locationDescription}) • {s.stationType}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div>
                      <label className="label-text" htmlFor="c-location">
                        Exact Drinking Water Station Location *
                      </label>
                      <input
                        id="c-location"
                        type="text"
                        required
                        className="input-field bg-white"
                        placeholder="e.g., Corridor near Main Staircase, right-wing water cooler"
                        value={form.location}
                        onChange={(e) => setForm({ ...form, location: e.target.value })}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Choose a building above to select the floor, water station number, and exact
                    water station location.
                  </p>
                )}
              </div>

              {/* Live AI Drinking Water Analysis Card */}
              <div className="rounded-2xl border border-teal-200/80 bg-gradient-to-br from-slate-50 to-teal-50/30 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-teal-300 shadow-sm">
                      {aiAnalyzing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-sm font-display font-bold text-navy-900">
                        AI Drinking Water Analysis
                      </h3>
                      <p className="text-xs text-slate-500">
                        Predicts main category, subcategory, urgency &amp; checks duplicate stations
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => runAiAnalysis({ silent: false })}
                    disabled={aiAnalyzing}
                    className="btn-secondary text-xs py-1.5 px-3"
                  >
                    {aiAnalyzing ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Analysing...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5 text-teal-600" /> Analyse with AI
                      </>
                    )}
                  </button>
                </div>

                {aiAnalyzing && !aiResult && (
                  <div className="flex items-center gap-2.5 rounded-xl bg-white border border-slate-200 p-3 text-xs text-slate-600">
                    <Loader2 className="h-4 w-4 animate-spin text-teal-600 shrink-0" />
                    <span>
                      Running drinking water NLP classification, urgency prediction &amp; station similarity scan...
                    </span>
                  </div>
                )}

                {aiError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                    {aiError}
                  </div>
                )}

                {aiResult && !aiResult.aiAvailable && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                      <Info className="h-4 w-4 text-amber-700 shrink-0" />
                      <span>AI Prediction Service Temporarily Offline</span>
                    </div>
                    <p className="text-xs text-amber-800">{aiResult.fallbackMessage}</p>
                  </div>
                )}

                {aiResult && aiResult.aiAvailable && (
                  <div className="space-y-3">
                    {aiResult.priority?.safetyNotice && (
                      <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 flex items-start gap-2.5 text-xs text-red-900">
                        <ShieldAlert className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                        <span>{aiResult.priority.safetyNotice}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {/* Predicted Category & Subcategory */}
                      <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Predicted Category &amp; Subcategory
                          </span>
                          <span className="rounded-full bg-teal-50 border border-teal-200 px-2 py-0.5 text-[11px] font-bold text-teal-800">
                            {Math.round((aiResult.classification?.confidence || 0) * 100)}% conf.
                          </span>
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-display font-bold text-navy-900">
                              {aiResult.classification?.predictedCategory}
                            </p>
                            {form.category === aiResult.classification?.predictedCategory &&
                            form.subcategory === aiResult.classification?.predictedSubcategory ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                                <Check className="h-3.5 w-3.5" /> Accepted
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  const predCat = aiResult.classification.predictedCategory;
                                  const predSub = aiResult.classification.predictedSubcategory;
                                  setTouchedCategory(true);
                                  setTouchedSubcategory(true);
                                  setForm((prev) => ({
                                    ...prev,
                                    category: predCat,
                                    subcategory: predSub || prev.subcategory,
                                  }));
                                }}
                                className="text-xs font-semibold text-teal-700 hover:text-teal-800 underline"
                              >
                                Apply Both
                              </button>
                            )}
                          </div>
                          {aiResult.classification?.predictedSubcategory && (
                            <p className="text-xs font-semibold text-teal-700">
                              Subcategory: {aiResult.classification.predictedSubcategory} (
                              {Math.round(
                                (aiResult.classification?.subcategoryConfidence || 0) * 100
                              )}
                              %)
                            </p>
                          )}
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-teal-600 transition-all duration-300"
                            style={{
                              width: `${Math.min(100, Math.round((aiResult.classification?.confidence || 0) * 100))}%`,
                            }}
                          />
                        </div>
                        {aiResult.classification?.explanation && (
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {aiResult.classification.explanation}
                          </p>
                        )}
                        {aiResult.classification?.limitationNote && (
                          <p className="text-[11px] text-amber-700 bg-amber-50 rounded-lg px-2.5 py-1.5 border border-amber-200/80">
                            {aiResult.classification.limitationNote}
                          </p>
                        )}
                      </div>

                      {/* Predicted Priority */}
                      <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Suggested Priority
                          </span>
                          <span className="rounded-full bg-navy-50 border border-navy-200 px-2 py-0.5 text-[11px] font-bold text-navy-900">
                            {Math.round((aiResult.priority?.confidence || 0) * 100)}% conf.
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <PriorityBadge
                            priority={aiResult.priority?.predictedPriority || 'Medium'}
                          />
                          {form.priority === aiResult.priority?.predictedPriority ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                              <Check className="h-3.5 w-3.5" /> Accepted
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setTouchedPriority(true);
                                setForm((prev) => ({
                                  ...prev,
                                  priority: aiResult.priority.predictedPriority,
                                }));
                              }}
                              className="text-xs font-semibold text-teal-700 hover:text-teal-800 underline"
                            >
                              Use Priority
                            </button>
                          )}
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-navy-800 transition-all duration-300"
                            style={{
                              width: `${Math.min(100, Math.round((aiResult.priority?.confidence || 0) * 100))}%`,
                            }}
                          />
                        </div>
                        {aiResult.priority?.explanation && (
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {aiResult.priority.explanation}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {aiResult && aiResult.duplicateMatches && aiResult.duplicateMatches.length > 0 && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                        <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
                        <span>Potential Duplicate Water Complaint(s) Detected</span>
                      </div>
                      <span className="text-[11px] font-semibold text-amber-800">
                        {aiResult.duplicateMatches.length} match(es)
                      </span>
                    </div>
                    <div className="space-y-2">
                      {aiResult.duplicateMatches.slice(0, 2).map((m) => (
                        <div
                          key={m._id || m.complaintId}
                          className="rounded-lg border border-amber-200 bg-white p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[11px] font-bold text-navy-900 bg-navy-50 px-1.5 py-0.5 rounded">
                                {m.complaintId}
                              </span>
                              <StatusBadge status={m.status} />
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                                {m.similarityPercent || Math.round((m.similarityScore || 0) * 100)}%
                                similar
                              </span>
                            </div>
                            <p className="text-xs font-semibold text-navy-900 truncate">{m.title}</p>
                            <p className="text-[11px] text-slate-500">Location: {m.location}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Link
                              to={`/student/track?id=${m.complaintId}`}
                              className="btn-secondary text-[11px] py-1.5 px-2.5"
                            >
                              <ExternalLink className="h-3 w-3" /> View
                            </Link>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => handleSupportSpecific(m._id)}
                              className="btn-navy text-[11px] py-1.5 px-2.5"
                            >
                              <ThumbsUp className="h-3 w-3" /> Same Issue (+1)
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {aiResult &&
                  aiResult.aiAvailable &&
                  (!aiResult.duplicateMatches || aiResult.duplicateMatches.length === 0) && (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      <span>No duplicate water complaints found at this station.</span>
                    </div>
                  )}
              </div>

              {/* Category, Subcategory, Department, Priority Review */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="label-text mb-0" htmlFor="c-category">
                      Main Water Category *
                    </label>
                    {aiResult?.classification?.predictedCategory &&
                      form.category === aiResult.classification.predictedCategory && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-2 py-0.5 text-[11px] font-semibold text-teal-700">
                          <Sparkles className="h-3 w-3" /> AI Selected
                        </span>
                      )}
                  </div>
                  <select
                    id="c-category"
                    className="input-field"
                    value={form.category}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                  >
                    {categories.map((cat) => (
                      <option key={cat.name} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="label-text mb-0" htmlFor="c-subcategory">
                      Specific Subcategory *
                    </label>
                    {aiResult?.classification?.predictedSubcategory &&
                      form.subcategory === aiResult.classification.predictedSubcategory && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 border border-teal-200 px-2 py-0.5 text-[11px] font-semibold text-teal-700">
                          <Sparkles className="h-3 w-3" /> AI Selected
                        </span>
                      )}
                  </div>
                  <select
                    id="c-subcategory"
                    className="input-field"
                    value={form.subcategory}
                    onChange={(e) => {
                      setTouchedSubcategory(true);
                      setForm({ ...form, subcategory: e.target.value });
                    }}
                  >
                    {currentSubcategories.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="label-text" htmlFor="c-dept">
                    Maintenance Department *
                  </label>
                  <select
                    id="c-dept"
                    required
                    className="input-field"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                  >
                    {departments.length === 0 && <option value="">Loading departments...</option>}
                    {departments.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="label-text mb-0" htmlFor="c-priority">
                      Priority Level *
                    </label>
                    {aiResult?.priority?.predictedPriority &&
                      form.priority === aiResult.priority.predictedPriority && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-navy-50 border border-navy-200 px-2 py-0.5 text-[11px] font-semibold text-navy-800">
                          <Sparkles className="h-3 w-3 text-teal-600" /> AI Suggested
                        </span>
                      )}
                  </div>
                  <select
                    id="c-priority"
                    className="input-field"
                    value={form.priority}
                    onChange={(e) => {
                      setTouchedPriority(true);
                      setForm({ ...form, priority: e.target.value });
                    }}
                  >
                    {COMPLAINT_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Image Evidence Upload */}
              <div>
                <label className="label-text">Upload Complaint Image (Optional, Max 5 MB)</label>
                {!previewUrl ? (
                  <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-8 cursor-pointer hover:border-teal-500 hover:bg-teal-50/30 transition-colors">
                    <UploadCloud className="h-8 w-8 text-teal-600 mb-2" />
                    <span className="text-sm font-semibold text-navy-900">
                      Click to attach a photo of the water station or issue
                    </span>
                    <span className="mt-1 text-xs text-slate-500">
                      Supports JPG, PNG, WEBP up to 5 MB
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      onChange={handleFileChange}
                    />
                  </label>
                ) : (
                  <div className="relative rounded-2xl border border-slate-200 bg-slate-50 p-3">
                    <img
                      src={previewUrl}
                      alt="Evidence preview"
                      className="max-h-56 w-full rounded-xl object-contain bg-white"
                    />
                    <button
                      type="button"
                      onClick={removeImage}
                      className="absolute top-5 right-5 rounded-full bg-navy-900/80 p-1.5 text-white hover:bg-red-600 transition-colors"
                      aria-label="Remove image"
                    >
                      <X className="h-4 w-4" />
                    </button>
                    <p className="mt-2 text-xs text-slate-500 truncate">{imageFile?.name}</p>
                  </div>
                )}
              </div>

              {/* Anonymous Option */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                {allowAnonymous ? (
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isAnonymous}
                      onChange={(e) => setForm({ ...form, isAnonymous: e.target.checked })}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    />
                    <div>
                      <p className="text-sm font-semibold text-navy-900">
                        Submit as Anonymous Complaint
                      </p>
                      <p className="text-xs text-slate-500">
                        Your identity will be hidden from department staff and public tracking
                        views.
                      </p>
                    </div>
                  </label>
                ) : (
                  <div className="flex items-center gap-2.5 text-xs text-slate-500">
                    <ShieldAlert className="h-4 w-4 text-slate-400 shrink-0" />
                    Anonymous complaint submissions are currently disabled by campus administration.
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="btn-secondary"
                  disabled={submitting}
                >
                  Reset
                </button>
                <button type="submit" disabled={submitting} className="btn-primary px-6">
                  {submitting ? 'Submitting...' : 'Submit Water Complaint'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
