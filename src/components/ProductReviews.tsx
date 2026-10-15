import { useEffect, useRef, useState } from 'react';
import { Link } from '@/context/RouterContext';
import { useAuth } from '@/context/AuthContext';
import { api, ApiError, type ReviewPage } from '@/services/api';
import { formatDate } from '@/utils/format';
import type { Review } from '@/types';
import { Star, Trash2 } from 'lucide-react';
import { StarRating } from '@/components/StarRating';
import { LoadingIndicator, LoadingSpinner } from '@/components/LoadingIndicator';
import { useSocketEvent } from '@/context/SocketContext';

const EMPTY_PAGINATION: ReviewPage['pagination'] = { page: 1, limit: 10, total: 0, pages: 0 };

function reviewErrorMessage(error: unknown, action: 'load' | 'create' | 'update' | 'delete') {
  if (!(error instanceof ApiError)) {
    return error instanceof Error ? error.message : 'The review request could not be completed.';
  }
  if (error.status === 401) return 'Please sign in again to continue.';
  if (error.status === 403) return 'You do not have permission to make this change.';
  if (error.status === 404) return 'This product or review could not be found. Refresh the page and try again.';
  if (error.status === 409 && action === 'create') {
    return 'You have already reviewed this product. Find your review in the list to edit it.';
  }
  if (error.status === 409) return 'This review changed while you were editing it. Refresh the review list and try again.';
  return error.message;
}

function reviewerInitial(name: string) {
  return name.trim().charAt(0).toUpperCase() || 'C';
}

export function ProductReviews({ productId, productRating, reviewCount, refreshProduct }: {
  productId: string;
  productRating: number;
  reviewCount: number;
  refreshProduct: (id: string) => Promise<unknown>;
}) {
  const { user, loading: authLoading } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [pagination, setPagination] = useState(EMPTY_PAGINATION);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [savedOwnReview, setSavedOwnReview] = useState<Review | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);
  const submittingRef = useRef(false);

  useSocketEvent('reviews:updated', (payload) => {
    if (payload.productId === productId) {
      setReloadKey((current) => current + 1);
      void refreshProduct(productId).catch((error: unknown) => {
        setLoadError(reviewErrorMessage(error, 'load'));
      });
    }
  });

  useEffect(() => {
    setReviews([]);
    setPagination(EMPTY_PAGINATION);
    setPage(1);
    setEditingReviewId(null);
    setSavedOwnReview(null);
    setRating(0);
    setComment('');
    setFormError(null);
    setSuccessMessage(null);
  }, [productId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    api.products.reviews.list(productId, page).then((result) => {
      if (!active) return;
      const lastPage = Math.max(1, result.pagination.pages);
      if (page > lastPage) {
        setPage(lastPage);
        return;
      }
      setReviews(result.reviews);
      setPagination(result.pagination);
    }).catch((error: unknown) => {
      if (active) setLoadError(reviewErrorMessage(error, 'load'));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [productId, page, reloadKey]);

  const existingOwnReview = user?.role === 'customer'
    ? reviews.find((review) => review.user.id === user.id)
    : undefined;
  const ownReview = user?.role === 'customer' && savedOwnReview?.user.id === user.id
    ? savedOwnReview
    : existingOwnReview;
  const isEditing = editingReviewId !== null;

  const startEditing = (review: Review) => {
    setEditingReviewId(review.id);
    setRating(review.rating);
    setComment(review.comment);
    setFormError(null);
    setSuccessMessage(null);
  };

  const cancelEditing = () => {
    setEditingReviewId(null);
    setRating(0);
    setComment('');
    setFormError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submittingRef.current) return;
    const trimmedComment = comment.trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      setFormError('Choose a rating from 1 to 5 stars.');
      return;
    }
    if (!trimmedComment || trimmedComment.length > 2000) {
      setFormError('Write a comment between 1 and 2000 characters.');
      return;
    }
    if (!user || user.role !== 'customer') {
      setFormError('Only signed-in customers can submit reviews.');
      return;
    }
    if (!isEditing && ownReview) {
      setFormError('You have already reviewed this product. Edit your existing review instead.');
      return;
    }

    submittingRef.current = true;
    setSaving(true);
    setFormError(null);
    setSuccessMessage(null);
    try {
      let savedReview: Review;
      if (editingReviewId) {
        savedReview = await api.products.reviews.update(productId, editingReviewId, { rating, comment: trimmedComment });
      } else {
        savedReview = await api.products.reviews.create(productId, { rating, comment: trimmedComment });
      }
      setSavedOwnReview(savedReview);
      setSuccessMessage(editingReviewId ? 'Your review has been updated.' : 'Your review has been submitted.');
      cancelEditing();
      setPage(1);
      setReloadKey((key) => key + 1);
      try {
        await refreshProduct(productId);
      } catch {
        setSuccessMessage('Your review was saved, but the updated product rating could not be refreshed. Please reload the page.');
      }
    } catch (error) {
      setFormError(reviewErrorMessage(error, editingReviewId ? 'update' : 'create'));
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  const handleDelete = async (review: Review) => {
    if (!window.confirm(`Delete ${review.user.id === user?.id ? 'your' : `${review.user.name}'s`} review? This cannot be undone.`)) return;
    setDeletingReviewId(review.id);
    setFormError(null);
    setSuccessMessage(null);
    try {
      await api.products.reviews.remove(productId, review.id);
      if (savedOwnReview?.id === review.id) setSavedOwnReview(null);
      if (editingReviewId === review.id) cancelEditing();
      setSuccessMessage('The review has been deleted.');
      setPage(1);
      setReloadKey((key) => key + 1);
      try {
        await refreshProduct(productId);
      } catch {
        setSuccessMessage('The review was deleted, but the updated product rating could not be refreshed. Please reload the page.');
      }
    } catch (error) {
      setFormError(reviewErrorMessage(error, 'delete'));
    } finally {
      setDeletingReviewId(null);
    }
  };

  return (
    <section aria-labelledby="product-reviews-heading" className="mt-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="product-reviews-heading" className="text-lg font-bold text-gray-900">Customer Reviews</h2>
          <p className="mt-1 text-sm text-gray-600">
            {reviewCount.toLocaleString('en-IN')} {reviewCount === 1 ? 'review' : 'reviews'}
          </p>
        </div>
        {reviewCount > 0 && (
          <div className="flex flex-wrap items-center gap-2" aria-label={`Average rating ${productRating.toFixed(1)} out of 5`}>
            <StarRating rating={productRating} />
            <span className="text-sm font-medium text-gray-700">{productRating.toFixed(1)} out of 5</span>
          </div>
        )}
      </div>

      {!authLoading && !user && (
        <p className="mt-4 rounded-md bg-blue-50 p-3 text-sm text-blue-800">
          <Link to="/login" className="font-semibold underline">Sign in</Link> as a customer to write a review.
        </p>
      )}
      {!authLoading && user && user.role !== 'customer' && user.role !== 'super_admin' && (
        <p className="mt-4 rounded-md bg-gray-50 p-3 text-sm text-gray-600">Only signed-in customers can write product reviews.</p>
      )}

      {user?.role === 'customer' && !authLoading && !loading && !loadError && !ownReview && (
        <form onSubmit={handleSubmit} className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-4">
          <h3 className="font-semibold text-gray-900">Write a customer review</h3>
          <ReviewEditor
            rating={rating}
            comment={comment}
            saving={saving}
            onRatingChange={setRating}
            onCommentChange={setComment}
          />
          {formError && <p role="alert" className="mt-3 text-sm text-red-700">{formError}</p>}
          <button type="submit" disabled={saving} className="mt-3 rounded-full border border-[#75d8d0] bg-[#9de8e1] px-5 py-2 text-sm font-medium text-gray-900 hover:bg-[#75d8d0] disabled:cursor-not-allowed disabled:opacity-60">
            {saving && <LoadingSpinner />}
            {saving ? 'Submitting…' : 'Submit review'}
          </button>
        </form>
      )}

      {ownReview && !isEditing && (
        <p className="mt-4 rounded-md bg-green-50 p-3 text-sm text-green-800">
          You have already reviewed this product. Use the edit control on your review to update it.
        </p>
      )}

      {successMessage && <p role="status" className="mt-3 text-sm text-green-700">{successMessage}</p>}
      {formError && isEditing && <p role="alert" className="mt-3 text-sm text-red-700">{formError}</p>}

      {loadError && (
        <div role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <p>{loadError}</p>
          <button type="button" onClick={() => setReloadKey((key) => key + 1)} className="mt-2 font-semibold underline">Retry</button>
        </div>
      )}

      {loading ? (
        <LoadingIndicator label="Loading reviews..." className="mt-5 justify-start" />
      ) : !loadError && reviews.length === 0 ? (
        <p className="mt-5 text-sm text-gray-500">No reviews yet. Be the first to review this product.</p>
      ) : !loadError && (
        <div className="mt-4 divide-y divide-gray-200">
          {reviews.map((review) => {
            const isOwner = user?.id === review.user.id;
            const canEdit = user?.role === 'customer' && isOwner;
            const canModerate = user?.role === 'super_admin';
            return (
              <article key={review.id} className="py-4 first:pt-0">
                <div className="flex items-start gap-3">
                  {review.user.avatar ? (
                    <img src={review.user.avatar} alt="" className="h-10 w-10 rounded-full object-cover" />
                  ) : (
                    <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-200 font-semibold text-gray-600">
                      {reviewerInitial(review.user.name)}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <h3 className="break-words font-medium text-gray-900">{review.user.name}</h3>
                      <StarRating rating={review.rating} size={14} />
                      <time className="text-xs text-gray-500" dateTime={review.updatedAt || review.createdAt}>
                        {formatDate(review.updatedAt || review.createdAt)}
                        {review.updatedAt && review.updatedAt !== review.createdAt ? ' (edited)' : ''}
                      </time>
                    </div>
                    {editingReviewId === review.id ? (
                      <form onSubmit={handleSubmit} className="mt-3">
                        <ReviewEditor
                          rating={rating}
                          comment={comment}
                          saving={saving}
                          onRatingChange={setRating}
                          onCommentChange={setComment}
                        />
                        {formError && <p role="alert" className="mt-3 text-sm text-red-700">{formError}</p>}
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button type="submit" disabled={saving} className="rounded-full border border-[#75d8d0] bg-[#9de8e1] px-4 py-2 text-sm font-medium disabled:opacity-60">
                            {saving && <LoadingSpinner />}
                            {saving ? 'Saving…' : 'Save changes'}
                          </button>
                          <button type="button" onClick={cancelEditing} disabled={saving} className="rounded-full border border-gray-300 px-4 py-2 text-sm disabled:opacity-60">Cancel</button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-700">{review.comment}</p>
                        {(canEdit || canModerate) && (
                          <div className="mt-3 flex flex-wrap gap-3">
                            {canEdit && (
                              <button type="button" onClick={() => startEditing(review)} disabled={saving || Boolean(deletingReviewId)} className="text-sm font-medium text-blue-700 hover:underline disabled:opacity-50">Edit your review</button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleDelete(review)}
                              disabled={saving || Boolean(deletingReviewId)}
                              className="inline-flex items-center gap-1 text-sm font-medium text-red-700 hover:underline disabled:opacity-60"
                            >
                              <Trash2 size={14} />
                              {deletingReviewId === review.id && <LoadingSpinner />}
                              {deletingReviewId === review.id ? 'Deleting…' : canModerate && !isOwner ? 'Moderate: delete review' : 'Delete'}
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {pagination.pages > 1 && !loadError && (
        <nav aria-label="Review pages" className="mt-4 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
          <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1 || loading} className="rounded border border-gray-300 px-3 py-1.5 text-sm disabled:opacity-40">Previous</button>
          <span className="text-sm text-gray-600">Page {page} of {pagination.pages}</span>
          <button type="button" onClick={() => setPage((current) => Math.min(pagination.pages, current + 1))} disabled={page >= pagination.pages || loading} className="rounded border border-gray-300 px-3 py-1.5 text-sm disabled:opacity-40">Next</button>
        </nav>
      )}
    </section>
  );
}

function ReviewEditor({ rating, comment, saving, onRatingChange, onCommentChange }: {
  rating: number;
  comment: string;
  saving: boolean;
  onRatingChange: (rating: number) => void;
  onCommentChange: (comment: string) => void;
}) {
  return (
    <div className="mt-3 space-y-3">
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-gray-700">Your rating</legend>
        <div className="flex flex-wrap items-center gap-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => onRatingChange(value)}
              disabled={saving}
              aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`}
              aria-pressed={rating === value}
              className="rounded p-1 text-[#ffa41c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60"
            >
              <Star size={24} fill={value <= rating ? 'currentColor' : 'none'} />
            </button>
          ))}
          <span className="ml-2 text-sm text-gray-600">{rating ? `${rating} out of 5` : 'Select 1 to 5 stars'}</span>
        </div>
      </fieldset>
      <div>
        <label htmlFor="product-review-comment" className="mb-1 block text-sm font-medium text-gray-700">Your review</label>
        <textarea
          id="product-review-comment"
          value={comment}
          onChange={(event) => onCommentChange(event.target.value)}
          maxLength={2000}
          rows={4}
          disabled={saving}
          placeholder="What did you think about this product?"
          className="block w-full min-w-0 resize-y rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1] disabled:bg-gray-100"
        />
        <p className="mt-1 text-right text-xs text-gray-500">{comment.length}/2000</p>
      </div>
    </div>
  );
}
