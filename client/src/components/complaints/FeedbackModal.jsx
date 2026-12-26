import { useState } from 'react';
import { Star } from 'lucide-react';
import Modal from '../common/Modal';
import { feedbackApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export default function FeedbackModal({ open, onClose, complaint, onSubmitted }) {
  const toast = useToast();
  const [rating, setRating] = useState(5);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!complaint) return;
    setSubmitting(true);
    try {
      const res = await feedbackApi.submit({
        complaintId: complaint._id,
        rating,
        comment: comment.trim(),
      });
      toast.success('Thank you! Your feedback has been submitted.');
      setComment('');
      setRating(5);
      if (onSubmitted) onSubmitted(res.feedback);
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const labels = {
    1: 'Very Dissatisfied',
    2: 'Dissatisfied',
    3: 'Neutral / Acceptable',
    4: 'Satisfied',
    5: 'Very Satisfied',
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Rate Resolution Quality"
      subtitle={complaint ? `${complaint.complaintId} — ${complaint.title}` : ''}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="label-text">Your Rating</label>
          <div className="flex items-center gap-2 mt-2">
            {[1, 2, 3, 4, 5].map((star) => {
              const active = star <= (hovered || rating);
              return (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHovered(star)}
                  onMouseLeave={() => setHovered(0)}
                  className="p-1 rounded-lg transition-transform hover:scale-110 focus:outline-none"
                  aria-label={`Rate ${star} stars`}
                >
                  <Star
                    className={`h-8 w-8 transition-colors ${
                      active ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                    }`}
                  />
                </button>
              );
            })}
            <span className="ml-2 text-sm font-semibold text-navy-900">
              {labels[hovered || rating]}
            </span>
          </div>
        </div>

        <div>
          <label className="label-text" htmlFor="feedback-comment">
            Comments (Optional)
          </label>
          <textarea
            id="feedback-comment"
            rows={4}
            className="input-field resize-none"
            placeholder="Share how quickly and effectively the campus issue was resolved..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={500}
          />
          <p className="mt-1 text-right text-[11px] text-slate-400">{comment.length}/500</p>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? 'Submitting...' : 'Submit Feedback'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
