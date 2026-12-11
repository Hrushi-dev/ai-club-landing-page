import { useEffect, useState, type FormEvent } from 'react';
import { Star, X } from 'lucide-react';
import type { ClubEvent } from '../data/events';
import {
  loadEventFeedback,
  saveEventFeedback,
  type EventFeedback,
} from '../lib/eventReportsStore';
import {
  loadRegistrations,
  type EventRegistration,
} from '../lib/registrationStore';
import {
  isValidRegisterNumber,
  normalizeRegisterNumber,
} from '../lib/registrationNumber';

interface EventFeedbackModalProps {
  event: ClubEvent;
  onClose: () => void;
}

export function EventFeedbackModal({
  event,
  onClose,
}: EventFeedbackModalProps) {
  const [feedback, setFeedback] = useState<EventFeedback[]>([]);
  const [attendeeName, setAttendeeName] = useState('');
  const [registerNo, setRegisterNo] = useState('');
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [rating, setRating] = useState(0);
  const [comments, setComments] = useState('');
  const [message, setMessage] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.all([loadEventFeedback(), loadRegistrations()]).then(
      ([items, eventRegistrations]) => {
        if (!active) return;
        setFeedback(items);
        setRegistrations(eventRegistrations);
      },
    );
    const onKeyDown = (keyboardEvent: KeyboardEvent) => {
      if (keyboardEvent.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [event.id, onClose]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSaved(false);
    const cleanRegisterNo = normalizeRegisterNumber(registerNo);
    if (!isValidRegisterNumber(cleanRegisterNo)) {
      setMessage('Enter a valid university register number.');
      return;
    }
    const registered = registrations.some((registration) => {
      if (registration.eventId !== event.id || registration.isWaitlist) return false;
      const teamMemberRegisterNos = registration.teamMembers
        .join(',')
        .match(/[A-Za-z0-9/-]{6,}/g)
        ?.map(normalizeRegisterNumber) ?? [];
      return [
        normalizeRegisterNumber(registration.registerNo),
        ...teamMemberRegisterNos,
      ].includes(cleanRegisterNo);
    });
    if (!registered) {
      setMessage('Feedback is available to confirmed participants. Check the register number entered for this event.');
      return;
    }
    if (feedback.some(
      (item) =>
        item.eventId === event.id &&
        normalizeRegisterNumber(item.registerNo) === cleanRegisterNo,
    )) {
      setMessage('Feedback has already been submitted for this register number.');
      return;
    }
    if (rating < 1 || rating > 5) {
      setMessage('Please choose a rating from 1 to 5 stars.');
      return;
    }
    const record: EventFeedback = {
      id: `FDB-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      eventId: event.id,
      eventTitle: event.title,
      registerNo: cleanRegisterNo,
      attendeeName: attendeeName.trim() || 'Anonymous',
      rating,
      comments: comments.trim(),
      createdAt: new Date().toISOString(),
    };
    const next = [...feedback, record];
    setFeedback(next);
    void saveEventFeedback(next);
    setSaved(true);
    setMessage('Thanks! Your feedback has been recorded.');
    setAttendeeName('');
    setRegisterNo('');
    setRating(0);
    setComments('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-feedback-title"
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-black/10 bg-[#FAF9F5] p-6 shadow-2xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close event feedback"
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full bg-[#ECE8E0] hover:bg-[#141414] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-600">
          Post-Event Feedback
        </p>
        <h2 id="event-feedback-title" className="mt-1 pr-10 text-2xl font-bold">
          {event.title}
        </h2>
        <p className="mt-1 text-xs text-[#141414]/55">{event.date}</p>

        {message && (
          <p
            role="status"
            className={`mt-4 rounded-xl px-4 py-3 text-sm ${
              saved
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border border-blue-200 bg-blue-50 text-blue-900'
            }`}
          >
            {message}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block space-y-1 text-xs font-medium">
            University register number
            <input
              required
              value={registerNo}
              onChange={(e) => setRegisterNo(e.target.value)}
              className="w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm font-mono"
              placeholder="e.g. 23ETCS042"
              maxLength={20}
            />
          </label>
          <label className="block space-y-1 text-xs font-medium">
            Your name (optional)
            <input
              value={attendeeName}
              onChange={(e) => setAttendeeName(e.target.value)}
              className="w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm"
              maxLength={100}
            />
          </label>
          <fieldset>
            <legend className="mb-2 text-xs font-medium">Rate this event</legend>
            <div className="flex gap-1" role="radiogroup" aria-label="Event rating">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={rating === value}
                  aria-label={`${value} star${value === 1 ? '' : 's'}`}
                  onClick={() => setRating(value)}
                  className="rounded p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <Star
                    className={`h-7 w-7 ${
                      value <= rating
                        ? 'fill-amber-400 text-amber-500'
                        : 'text-[#141414]/25'
                    }`}
                  />
                </button>
              ))}
            </div>
          </fieldset>
          <label className="block space-y-1 text-xs font-medium">
            What went well? What could we improve?
            <textarea
              required
              rows={4}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              maxLength={2000}
              className="w-full resize-y rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm"
            />
          </label>
          <button
            type="submit"
            className="w-full rounded-xl bg-[#141414] px-4 py-3 text-sm font-semibold text-white hover:bg-blue-600"
          >
            Send feedback
          </button>
        </form>
      </div>
    </div>
  );
}
