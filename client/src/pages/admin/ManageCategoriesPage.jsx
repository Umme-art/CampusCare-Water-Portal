import { useEffect, useState } from 'react';
import {
  FolderKanban,
  Layers,
  Plus,
  Trash2,
  Power,
  Edit3,
  Check,
  X,
} from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import EmptyState from '../../components/common/EmptyState';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { categoryApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export default function ManageCategoriesPage({ initialView = 'categories' }) {
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(initialView);

  // Add Main Category Form
  const [newCat, setNewCat] = useState({ name: '', code: '', description: '' });
  const [savingCat, setSavingCat] = useState(false);

  // Edit Main Category Inline
  const [editingCatId, setEditingCatId] = useState(null);
  const [editCatForm, setEditCatForm] = useState({ name: '', description: '' });

  // Subcategory Management State
  const [selectedCatId, setSelectedCatId] = useState('');
  const [newSubName, setNewSubName] = useState('');
  const [savingSub, setSavingSub] = useState(false);
  const [editingSubId, setEditingSubId] = useState(null);
  const [editSubName, setEditSubName] = useState('');

  useEffect(() => {
    setActiveTab(initialView);
  }, [initialView]);

  const loadCategories = async () => {
    setLoading(true);
    try {
      const data = await categoryApi.getAll();
      const list = data.categories || [];
      setCategories(list);
      if (list.length > 0 && !list.some((c) => c._id === selectedCatId)) {
        setSelectedCatId(list[0]._id);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load drinking water categories.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newCat.name.trim() || !newCat.code.trim()) {
      toast.error('Category name and code are required.');
      return;
    }
    setSavingCat(true);
    try {
      await categoryApi.create(newCat);
      toast.success('Main water category created.');
      setNewCat({ name: '', code: '', description: '' });
      await loadCategories();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingCat(false);
    }
  };

  const handleSaveCategoryEdit = async (catId) => {
    try {
      await categoryApi.update(catId, editCatForm);
      toast.success('Category updated.');
      setEditingCatId(null);
      await loadCategories();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleToggleCategory = async (cat) => {
    try {
      await categoryApi.update(cat._id, { isActive: !cat.isActive });
      toast.success(`${cat.name} marked ${cat.isActive ? 'inactive' : 'active'}.`);
      await loadCategories();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteCategory = async (cat) => {
    if (!window.confirm(`Delete drinking water category "${cat.name}"?`)) return;
    try {
      await categoryApi.remove(cat._id);
      toast.success('Category removed.');
      await loadCategories();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleAddSubcategory = async (e) => {
    e.preventDefault();
    if (!selectedCatId || !newSubName.trim()) {
      toast.error('Select a main category and enter a subcategory name.');
      return;
    }
    setSavingSub(true);
    try {
      await categoryApi.addSubcategory(selectedCatId, newSubName.trim());
      toast.success('Subcategory added.');
      setNewSubName('');
      await loadCategories();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingSub(false);
    }
  };

  const handleSaveSubEdit = async (catId, subId) => {
    if (!editSubName.trim()) return;
    try {
      await categoryApi.updateSubcategory(catId, subId, { name: editSubName.trim() });
      toast.success('Subcategory updated.');
      setEditingSubId(null);
      await loadCategories();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleToggleSub = async (catId, sub) => {
    try {
      await categoryApi.updateSubcategory(catId, sub._id, { isActive: !sub.isActive });
      toast.success(`"${sub.name}" ${sub.isActive ? 'disabled' : 'enabled'}.`);
      await loadCategories();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteSub = async (catId, sub) => {
    if (!window.confirm(`Delete subcategory "${sub.name}"?`)) return;
    try {
      await categoryApi.removeSubcategory(catId, sub._id);
      toast.success('Subcategory deleted.');
      await loadCategories();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const selectedCategory = categories.find((c) => c._id === selectedCatId) || categories[0];

  return (
    <DashboardLayout
      title={activeTab === 'subcategories' ? 'Manage Water Subcategories' : 'Manage Water Categories'}
      subtitle="Configure campus drinking-water main categories and issue subcategories"
      actions={
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'categories'
                ? 'bg-navy-900 text-white'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <FolderKanban className="h-3.5 w-3.5" /> Main Categories
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('subcategories')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'subcategories'
                ? 'bg-navy-900 text-white'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Layers className="h-3.5 w-3.5" /> Subcategories
          </button>
        </div>
      }
    >
      {loading ? (
        <LoadingSpinner label="Loading drinking water categories..." />
      ) : activeTab === 'categories' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Add Main Category Form */}
          <div className="lg:col-span-4 card p-5 h-fit space-y-4">
            <h2 className="text-base font-display font-bold text-navy-900">
              Add Main Category
            </h2>
            <form onSubmit={handleCreateCategory} className="space-y-3.5">
              <div>
                <label className="label-text">Category Name *</label>
                <input
                  type="text"
                  required
                  className="input-field"
                  placeholder="e.g., Water Pressure & Storage"
                  value={newCat.name}
                  onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">Short Code *</label>
                <input
                  type="text"
                  required
                  className="input-field uppercase"
                  placeholder="e.g., WATER_PRES"
                  value={newCat.code}
                  onChange={(e) => setNewCat({ ...newCat, code: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">Description</label>
                <textarea
                  rows={3}
                  className="input-field"
                  placeholder="Scope of drinking water issues under this category..."
                  value={newCat.description}
                  onChange={(e) => setNewCat({ ...newCat, description: e.target.value })}
                />
              </div>
              <button type="submit" disabled={savingCat} className="btn-primary w-full">
                <Plus className="h-4 w-4" />
                {savingCat ? 'Creating...' : 'Create Water Category'}
              </button>
            </form>
          </div>

          {/* Categories List */}
          <div className="lg:col-span-8 space-y-3">
            {categories.length === 0 ? (
              <EmptyState title="No categories configured" description="Add a drinking water category." />
            ) : (
              categories.map((cat) => (
                <div key={cat._id} className="card p-5 space-y-3">
                  {editingCatId === cat._id ? (
                    <div className="space-y-3">
                      <input
                        type="text"
                        className="input-field"
                        value={editCatForm.name}
                        onChange={(e) => setEditCatForm({ ...editCatForm, name: e.target.value })}
                      />
                      <input
                        type="text"
                        className="input-field"
                        value={editCatForm.description}
                        onChange={(e) =>
                          setEditCatForm({ ...editCatForm, description: e.target.value })
                        }
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingCatId(null)}
                          className="btn-secondary text-xs py-1.5"
                        >
                          <X className="h-3.5 w-3.5" /> Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveCategoryEdit(cat._id)}
                          className="btn-primary text-xs py-1.5"
                        >
                          <Check className="h-3.5 w-3.5" /> Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-bold bg-navy-50 text-navy-900 px-2 py-0.5 rounded">
                            {cat.code}
                          </span>
                          <h3 className="text-base font-display font-bold text-navy-900">
                            {cat.name}
                          </h3>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              cat.isActive
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border border-slate-200'
                            }`}
                          >
                            {cat.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        {cat.description && (
                          <p className="mt-1 text-xs text-slate-600">{cat.description}</p>
                        )}
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {(cat.subcategories || []).map((s) => (
                            <span
                              key={s._id || s.name}
                              className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium ${
                                s.isActive !== false
                                  ? 'bg-teal-50/70 border-teal-200 text-teal-900'
                                  : 'bg-slate-50 border-slate-200 text-slate-400 line-through'
                              }`}
                            >
                              {s.name}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCatId(cat._id);
                            setActiveTab('subcategories');
                          }}
                          className="btn-secondary text-xs py-1.5 px-2.5"
                        >
                          <Layers className="h-3.5 w-3.5" /> Subcategories (
                          {(cat.subcategories || []).length})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCatId(cat._id);
                            setEditCatForm({ name: cat.name, description: cat.description || '' });
                          }}
                          className="btn-secondary text-xs py-1.5 px-2.5"
                          title="Edit category"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleCategory(cat)}
                          className="btn-secondary text-xs py-1.5 px-2.5"
                          title="Toggle active status"
                        >
                          <Power className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat)}
                          className="rounded-xl border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                          title="Delete category"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        /* Subcategories Tab */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-4">
            <div className="card p-5 space-y-3">
              <label className="label-text">Select Main Category</label>
              <select
                className="input-field"
                value={selectedCategory?._id || ''}
                onChange={(e) => setSelectedCatId(e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({(c.subcategories || []).length})
                  </option>
                ))}
              </select>

              <form onSubmit={handleAddSubcategory} className="space-y-3 pt-2 border-t border-slate-100">
                <label className="label-text">New Subcategory Name *</label>
                <input
                  type="text"
                  required
                  className="input-field"
                  placeholder="e.g., Warm drinking water in cooler"
                  value={newSubName}
                  onChange={(e) => setNewSubName(e.target.value)}
                />
                <button type="submit" disabled={savingSub} className="btn-primary w-full">
                  <Plus className="h-4 w-4" />
                  {savingSub ? 'Adding...' : 'Add Subcategory'}
                </button>
              </form>
            </div>
          </div>

          <div className="lg:col-span-8 card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-display font-bold text-navy-900">
                  Subcategories under {selectedCategory?.name || '—'}
                </h2>
                <p className="text-xs text-slate-500">
                  Enable, rename, or remove subcategories available in student complaint forms
                </p>
              </div>
              <span className="rounded-full bg-navy-50 px-2.5 py-0.5 text-xs font-bold text-navy-900">
                {(selectedCategory?.subcategories || []).length} total
              </span>
            </div>

            {!selectedCategory || (selectedCategory.subcategories || []).length === 0 ? (
              <EmptyState
                title="No subcategories yet"
                description="Add a specific drinking-water subcategory on the left."
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {selectedCategory.subcategories.map((sub) => (
                  <div
                    key={sub._id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    {editingSubId === sub._id ? (
                      <div className="flex items-center gap-2 flex-1">
                        <input
                          type="text"
                          className="input-field flex-1"
                          value={editSubName}
                          onChange={(e) => setEditSubName(e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveSubEdit(selectedCategory._id, sub._id)}
                          className="btn-primary text-xs py-1.5"
                        >
                          <Check className="h-3.5 w-3.5" /> Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSubId(null)}
                          className="btn-secondary text-xs py-1.5"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              sub.isActive !== false ? 'bg-teal-500' : 'bg-slate-300'
                            }`}
                          />
                          <span
                            className={`text-sm font-semibold ${
                              sub.isActive !== false
                                ? 'text-navy-900'
                                : 'text-slate-400 line-through'
                            }`}
                          >
                            {sub.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSubId(sub._id);
                              setEditSubName(sub.name);
                            }}
                            className="btn-secondary text-xs py-1 px-2.5"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Rename
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleSub(selectedCategory._id, sub)}
                            className="btn-secondary text-xs py-1 px-2.5"
                          >
                            {sub.isActive !== false ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSub(selectedCategory._id, sub)}
                            className="rounded-xl border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
