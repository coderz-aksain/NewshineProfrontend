import { useRef, useState } from 'react';
import { Image, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import type { Category } from '@/types';
import { ApiError } from '@/services/api';
import { LoadingIndicator, LoadingSpinner } from '@/components/LoadingIndicator';

type CategoryDraft = { name: string; description: string; imageUrl: string };
const emptyDraft: CategoryDraft = { name: '', description: '', imageUrl: '' };

export function CategoryManagement() {
  const { categories, categoriesLoading, categoriesError, refreshCategories, createCategory, updateCategory, deleteCategory } = useStore();
  const [draft, setDraft] = useState<CategoryDraft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [operationSuccess, setOperationSuccess] = useState<string | null>(null);
  const [deleteConflictCount, setDeleteConflictCount] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const savingRef = useRef(false);

  const resetForm = () => {
    setDraft(emptyDraft);
    setEditingId(null);
    setOperationError(null);
  };

  const startEdit = (category: Category) => {
    if (!category.id) return;
    setEditingId(category.id);
    setDraft({ name: category.name, description: category.description, imageUrl: category.imageUrl });
    setOperationError(null);
    setOperationSuccess(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingRef.current) return;
    const name = draft.name.trim();
    if (!name) {
      setOperationError('Enter a category name.');
      return;
    }
    const duplicate = categories.some((category) => category.name.toLocaleLowerCase() === name.toLocaleLowerCase() && category.id !== editingId);
    if (duplicate) {
      setOperationError('A category with this name already exists.');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setOperationError(null);
    setOperationSuccess(null);
    try {
      const input = { name, description: draft.description.trim(), imageUrl: draft.imageUrl.trim() };
      if (editingId) await updateCategory(editingId, input);
      else await createCategory(input);
      setOperationSuccess(editingId ? 'Category updated.' : 'Category created.');
      resetForm();
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : 'Unable to save category.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleDelete = async (category: Category) => {
    if (!category.id || savingRef.current) return;
    if (!window.confirm(`Delete “${category.name}”? This cannot be undone.`)) return;
    savingRef.current = true;
    setSaving(true);
    setDeletingId(category.id);
    setOperationError(null);
    setOperationSuccess(null);
    setDeleteConflictCount(null);
    try {
      await deleteCategory(category.id);
      setOperationSuccess(`“${category.name}” was deleted.`);
      if (editingId === category.id) resetForm();
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : 'Unable to delete category.');
      if (error instanceof ApiError && error.status === 409) {
        setDeleteConflictCount(error.productCount ?? category.productCount ?? category.count);
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
      setDeletingId(null);
    }
  };

  return (
    <div className="min-w-0 space-y-4">
      <div>
        <h2 className="text-xl font-bold text-gray-900">Category management</h2>
        <p className="mt-1 text-sm text-gray-600">Manage storefront categories and their product assignments.</p>
      </div>

      {(categoriesError || operationError) && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <p>{operationError || categoriesError}</p>
          {deleteConflictCount !== null && (
            <p className="mt-1">This category still has {deleteConflictCount} product{deleteConflictCount === 1 ? '' : 's'}. Move those products to another category, then try deleting it again.</p>
          )}
          {categoriesError && !operationError && (
            <button type="button" onClick={() => void refreshCategories()} className="mt-2 font-semibold underline">Retry category loading</button>
          )}
        </div>
      )}
      {operationSuccess && <p role="status" aria-live="polite" className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-800">{operationSuccess}</p>}

      <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-label="Category list" className="overflow-hidden rounded-md border border-gray-200 bg-white">
          <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
            <h3 className="font-semibold text-gray-900">Categories</h3>
            <span className="text-xs text-gray-500">{categories.length} total</span>
          </div>
          {categoriesLoading && categories.length === 0 ? (
            <LoadingIndicator label="Loading categories..." className="px-4 py-8" />
          ) : categories.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-gray-800">No categories yet</p>
              <p className="mt-1 text-xs text-gray-500">Create a category to make it available in the storefront and product forms.</p>
            </div>
          ) : (
            <ul className="divide-y divide-gray-100">
              {categories.map((category) => (
                <li key={category.id || category.name} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  {category.imageUrl ? (
                    <img src={category.imageUrl} alt="" className="h-12 w-12 rounded border border-gray-100 object-cover" />
                  ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded bg-gray-100 text-gray-400"><Image size={18} aria-hidden="true" /></span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="truncate text-sm font-semibold text-gray-900">{category.name}</h4>
                      {!category.id && <span className="rounded bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-500">Legacy · read-only</span>}
                    </div>
                    <p className="break-words text-xs text-gray-500">{category.description || 'No description'} · {category.productCount ?? category.count} products</p>
                  </div>
                  {category.id && (
                    <div className="flex shrink-0 items-center gap-1">
                      <button type="button" disabled={saving} onClick={() => startEdit(category)} aria-label={`Edit ${category.name}`} className="rounded p-2 text-gray-600 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f08804] disabled:opacity-50"><Pencil size={16} /></button>
                      <button type="button" disabled={saving} onClick={() => void handleDelete(category)} aria-label={`Delete ${category.name}`} className="rounded p-2 text-red-600 hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-600 disabled:opacity-50">
                        {deletingId === category.id ? <LoadingSpinner /> : <Trash2 size={16} />}
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="h-fit rounded-md border border-gray-200 bg-white p-4">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="font-semibold text-gray-900">{editingId ? 'Edit category' : 'Add category'}</h3>
            {editingId && <button type="button" onClick={resetForm} aria-label="Cancel category edit" className="rounded p-1 text-gray-500 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f08804]"><X size={17} /></button>}
          </div>
          <form onSubmit={(event) => void handleSubmit(event)} className="space-y-3">
            <label className="block">
              <span className="text-sm font-medium text-gray-700">Name</span>
              <input autoFocus={Boolean(editingId)} type="text" required maxLength={80} value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} className="mt-1 w-full min-w-0 rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f08804]" />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-gray-700">Description <span className="font-normal text-gray-400">(optional)</span></span>
              <textarea rows={3} maxLength={500} value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} className="mt-1 w-full min-w-0 rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f08804]" />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-gray-700">Image URL <span className="font-normal text-gray-400">(optional)</span></span>
              <input type="url" value={draft.imageUrl} onChange={(event) => setDraft((current) => ({ ...current, imageUrl: event.target.value }))} placeholder="https://example.com/category.jpg" className="mt-1 w-full min-w-0 rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f08804]" />
            </label>
            <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-md bg-[#9de8e1] px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-[#75d8d0] disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f08804] focus-visible:ring-offset-2">
              {saving ? <LoadingSpinner /> : editingId ? <Pencil size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
              {saving ? 'Saving...' : editingId ? 'Save changes' : 'Create category'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
