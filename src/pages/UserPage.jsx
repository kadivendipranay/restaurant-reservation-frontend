//UserPage.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShoppingBag, Utensils, CalendarDays, ArrowRight, RefreshCw } from "lucide-react";
import { getMyOrders } from "../services/orderService";
import API from "../api/api";
import Navbar from "../components/Navbar";
import Spinner from "../components/Spinner";
import { useAuth } from "../context/AuthContext";
import { toast } from "react-toastify";
import "../styles/UserPage.css";

const TIME_SLOTS = [
  "17:00-18:00",
  "18:00-19:00",
  "19:00-20:00",
  "20:00-21:00",
];

const OCCASIONS = ["None", "Birthday", "Anniversary", "Business", "Date Night"];

const getLocalDate = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getMaxReservationDate = () => {
  const maxDate = new Date();
  maxDate.setFullYear(maxDate.getFullYear() + 1);
  return getLocalDate(maxDate);
};

const formatDate = (value) => {
  if (!value) return "Date not available";
  const dateString = String(value).slice(0, 10);
  const dateValue = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(dateValue.getTime())) return dateString;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(dateValue);
};

const formatClockTime = (value) => {
  const [hours, minutes] = String(value || "").split(":").map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return value || "";
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
};

const formatTime = (slot) => {
  if (!slot || typeof slot !== "string") return "Time not available";
  const [start, end] = slot.split("-");
  if (!start || !end) return slot;
  return `${formatClockTime(start)} – ${formatClockTime(end)}`;
};

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;


const ORDER_LABELS = {
  PLACED: "Placed", CONFIRMED: "Confirmed", PREPARING: "Preparing",
  READY: "Ready", OUT_FOR_DELIVERY: "Out for delivery",
  COMPLETED: "Completed", CANCELLED: "Cancelled",
};
const ORDER_TYPES = { DINE_IN: "Dine-in", TAKEAWAY: "Takeaway", DELIVERY: "Delivery" };
const orderPrice = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

function FoodOrderOverview() {
  const [orders, setOrders] = useState([]);
  const [total, setTotal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    async function load() {
      try {
        const response = await getMyOrders(1, 3);
        if (!response?.success || !Array.isArray(response.data)) {
          throw new Error(response?.message || "Unable to load food orders.");
        }
        if (active) {
          setOrders(response.data.slice(0, 3));
          setTotal(response.pagination?.total ?? null);
        }
      } catch (err) {
        if (active) setError(getErrorMessage(err, "Unable to load food orders."));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [refresh]);

  const jumpTo = (id) => document.getElementById(id)?.scrollIntoView({ block: "start" });

  return (
    <section className="ud-food-overview" aria-label="Customer shortcuts and food orders">
      <nav className="ud-quick-grid" aria-label="Dashboard shortcuts">
        <button type="button" className="ud-quick" onClick={() => jumpTo("ud-book-table")}>
          <CalendarDays aria-hidden="true" /><span><strong>Book a table</strong><small>Plan your next visit</small></span><ArrowRight size={18} />
        </button>
        <button type="button" className="ud-quick" onClick={() => jumpTo("ud-reservations")}>
          <CalendarDays aria-hidden="true" /><span><strong>My reservations</strong><small>Manage table bookings</small></span><ArrowRight size={18} />
        </button>
        <Link className="ud-quick" to="/my-orders">
          <ShoppingBag aria-hidden="true" /><span><strong>My orders</strong><small>{loading || error || total === null ? "View order history" : `${total} total orders`}</small></span><ArrowRight size={18} />
        </Link>
        <Link className="ud-quick" to="/food-recommendations">
          <Utensils aria-hidden="true" /><span><strong>Explore food</strong><small>Discover our menu</small></span><ArrowRight size={18} />
        </Link>
      </nav>
      <section className="dashboard-panel ud-recent" aria-labelledby="ud-recent-title">
        <div className="ud-recent-heading">
          <div><span className="panel-kicker">YOUR FOOD JOURNEY</span><h2 id="ud-recent-title">Recent food orders</h2><p>Your latest orders, all in one place.</p></div>
          <div className="ud-recent-actions">
            <button type="button" className="ud-order-refresh" disabled={loading} onClick={() => setRefresh(v => v + 1)} aria-label="Refresh food orders"><RefreshCw size={18} /> Refresh</button>
            <Link className="ud-order-link" to="/my-orders">View all orders <ArrowRight size={16} /></Link>
          </div>
        </div>
        {loading ? <div role="status" className="ud-order-empty">Loading your food orders…</div> : error ? (
          <div className="ud-order-empty"><p role="alert">{error}</p><button type="button" onClick={() => setRefresh(v => v + 1)}>Try again</button></div>
        ) : orders.length === 0 ? (
          <div className="ud-order-empty"><ShoppingBag size={32} /><h3>No food orders yet</h3><p>Discover your next favourite dish.</p><Link className="ud-order-link" to="/food-recommendations">Explore menu <ArrowRight size={16} /></Link></div>
        ) : (
          <div className="ud-recent-grid">
            {orders.map(order => {
              const items = Array.isArray(order.items) ? order.items : [];
              const first = items[0];
              return <article className="ud-order-card" key={order._id}>
                <div className="ud-order-top"><img src={first?.image || "/images/food-spread.avif"} alt="" loading="lazy" onError={e => { if (!e.currentTarget.dataset.fallback) { e.currentTarget.dataset.fallback = "1"; e.currentTarget.src = "/images/food-spread.avif"; } }} /><div><h3>{first?.name || "Food order"}</h3><small>{items.length > 1 ? `+ ${items.length - 1} more dishes · ` : ""}{ORDER_TYPES[order.orderType] || order.orderType}</small></div></div>
                <div className="ud-order-meta"><span className={`ud-order-status ud-order-status-${String(order.status).toLowerCase()}`}>{ORDER_LABELS[order.status] || order.status}</span><strong>{orderPrice.format(order.totalAmount)}</strong></div>
                <small className="ud-order-ref">{order.orderNumber}</small>
                <Link className="ud-order-link" to={`/order-confirmation/${encodeURIComponent(order._id)}`}>View details <ArrowRight size={16} /></Link>
              </article>;
            })}
          </div>
        )}
      </section>
    </section>
  );
}

export default function UserPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  // Booking / Reschedule form state
  const [editingReservation, setEditingReservation] = useState(null);
  const [date, setDate] = useState("");
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0]);
  const [guests, setGuests] = useState("2");
  const [occasion, setOccasion] = useState("None");
  const [specialRequests, setSpecialRequests] = useState("");

  // Live slot availability map: { "17:00-18:00": 3, ... }
  const [slotAvailability, setSlotAvailability] = useState({});

  // All user reservations (filtered locally so top stat cards stay accurate)
  const [allReservations, setAllReservations] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ACTIVE");
  const [loading, setLoading] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const today = useMemo(() => getLocalDate(), []);
  const maxDate = useMemo(() => getMaxReservationDate(), []);

  const counts = useMemo(
    () => ({
      active: allReservations.filter((item) => item.status === "ACTIVE").length,
      completed: allReservations.filter((item) => item.status === "COMPLETED")
        .length,
      cancelled: allReservations.filter((item) => item.status === "CANCELLED")
        .length,
    }),
    [allReservations]
  );

  const visibleReservations = useMemo(() => {
    if (statusFilter === "ALL") return allReservations;
    return allReservations.filter((item) => item.status === statusFilter);
  }, [allReservations, statusFilter]);

  const handleLogout = () => {
    if (!window.confirm("Are you sure you want to sign out?")) return;
    logout();
    navigate("/login", { replace: true });
  };

  const resetForm = useCallback(() => {
    setEditingReservation(null);
    setDate("");
    setTimeSlot(TIME_SLOTS[0]);
    setGuests("2");
    setOccasion("None");
    setSpecialRequests("");
    setSlotAvailability({});
  }, []);

  const fetchMyReservations = useCallback(async () => {
    setLoadingList(true);
    try {
      const response = await API.get("/reservations/my");
      const data = response?.data;
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.reservations)
        ? data.reservations
        : [];
      setAllReservations(list);

      setEditingReservation((currentEditing) => {
        if (!currentEditing) return null;
        const stillExists = list.some(
          (item) => item._id === currentEditing._id && item.status === "ACTIVE"
        );
        return stillExists ? currentEditing : null;
      });
    } catch (error) {
      setAllReservations([]);
      toast.error(getErrorMessage(error, "Failed to load your reservations."));
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    fetchMyReservations();
  }, [fetchMyReservations]);

  // Fetch live slot availability whenever date or guest count changes
  useEffect(() => {
    const guestCount = Number(guests);
    if (
      !date ||
      !Number.isInteger(guestCount) ||
      guestCount < 1 ||
      guestCount > 20
    ) {
      setSlotAvailability({});
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await API.get("/reservations/availability", {
          params: { date, guests: guestCount },
        });
        if (cancelled) return;
        const map = {};
        (res.data?.slots || []).forEach((slotItem) => {
          map[slotItem.timeSlot] = slotItem.availableTables;
        });
        setSlotAvailability(map);
      } catch {
        if (!cancelled) setSlotAvailability({});
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [date, guests]);

  const handleStartReschedule = (reservation) => {
    setEditingReservation(reservation);
    setDate(String(reservation.date || "").slice(0, 10));
    setTimeSlot(reservation.timeSlot || TIME_SLOTS[0]);
    setGuests(String(reservation.guests || "2"));
    setOccasion(reservation.occasion || "None");
    setSpecialRequests(reservation.specialRequests || "");
    document.getElementById("ud-book-table")?.scrollIntoView({ block: "start" });
  };

  const handleSubmitReservation = async (event) => {
    event.preventDefault();

    if (!date || !timeSlot) {
      toast.warning("Please select a date and time slot.");
      return;
    }
    if (date < today || date > maxDate) {
      toast.warning("Choose a date from today through the next 12 months.");
      return;
    }
    if (!TIME_SLOTS.includes(timeSlot)) {
      toast.warning("Please select a valid time slot.");
      return;
    }

    const guestCount = Number(guests);
    if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 20) {
      toast.warning("Guests must be a whole number between 1 and 20.");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        date,
        timeSlot,
        guests: guestCount,
        occasion,
        specialRequests: specialRequests.trim(),
      };

      if (editingReservation) {
        const response = await API.patch(
          `/reservations/${editingReservation._id}`,
          payload
        );
        toast.success(
          response?.data?.message || "Reservation rescheduled successfully!"
        );
      } else {
        const response = await API.post("/reservations", payload);
        toast.success(
          response?.data?.message || "Reservation created successfully!"
        );
      }

      resetForm();
      await fetchMyReservations();
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          editingReservation
            ? "Unable to reschedule reservation."
            : "Reservation failed. Please try again."
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCancelReservation = async (id) => {
    if (actionLoadingId !== null || loading || !id) return;
    if (!window.confirm("Are you sure you want to cancel this reservation?")) {
      return;
    }

    setActionLoadingId(id);
    try {
      const response = await API.patch(`/reservations/${id}/cancel`);
      toast.success(
        response?.data?.message || "Reservation cancelled successfully."
      );
      if (editingReservation?._id === id) resetForm();
      await fetchMyReservations();
    } catch (error) {
      toast.error(getErrorMessage(error, "Unable to cancel this reservation."));
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="user-page">
      <Navbar />

      <main className="user-dashboard">
        <section className="dashboard-welcome">
          <div className="welcome-copy">
            <span className="eyebrow">
              <span className="eyebrow-dot" /> YOUR DINING SPACE
            </span>
            <h1>
              Your next great meal <span>starts here.</span>
            </h1>
            <p>
              Book your table, explore our menu, and manage your food orders
              in one place.
            </p>
            <div className="welcome-highlights">
              <span>
                <span className="highlight-check">✓</span> Instant table matching
              </span>
              <span>
                <span className="highlight-check">✓</span> Easy rescheduling
              </span>
            </div>
          </div>

          <button type="button" className="logout-button" onClick={handleLogout}>
            <span aria-hidden="true">↗</span> Sign out
          </button>

          <div className="welcome-art" aria-hidden="true">
            <div className="art-circle art-circle-one" />
            <div className="art-circle art-circle-two" />
            <div className="art-plate">
              <span>✦</span>
              <div className="plate-ring" />
            </div>
            <span className="art-spark spark-one">✧</span>
            <span className="art-spark spark-two">✦</span>
          </div>
        </section>

        <FoodOrderOverview />

        <section className="stats-grid" aria-label="Reservation overview">
          <article className="stat-card stat-card-amber">
            <div className="stat-icon stat-icon-amber" aria-hidden="true">
              ⌂
            </div>
            <div className="stat-content">
              <span className="stat-label">Active bookings</span>
              <strong>{counts.active}</strong>
              <small>Ready for your next visit</small>
            </div>
          </article>
          <article className="stat-card stat-card-green">
            <div className="stat-icon stat-icon-green" aria-hidden="true">
              ✓
            </div>
            <div className="stat-content">
              <span className="stat-label">Completed</span>
              <strong>{counts.completed}</strong>
              <small>Memories made</small>
            </div>
          </article>
          <article className="stat-card stat-card-rose">
            <div className="stat-icon stat-icon-rose" aria-hidden="true">
              ↺
            </div>
            <div className="stat-content">
              <span className="stat-label">Cancelled</span>
              <strong>{counts.cancelled}</strong>
              <small>Past booking changes</small>
            </div>
          </article>
        </section>

        <div className="dashboard-columns">
          <section id="ud-book-table" className="dashboard-panel booking-panel">
            <div className="panel-heading">
              <div className="panel-icon">✦</div>
              <div>
                <span className="panel-kicker">
                  {editingReservation ? "MODIFY BOOKING" : "PLAN A VISIT"}
                </span>
                <h2>
                  {editingReservation
                    ? "Reschedule reservation"
                    : "Reserve your table"}
                </h2>
                <p>
                  {editingReservation
                    ? `Updating Booking ID · ${String(editingReservation._id)
                        .slice(-8)
                        .toUpperCase()}`
                    : "A few details and you're all set."}
                </p>
              </div>
            </div>

            <form className="booking-form" onSubmit={handleSubmitReservation}>
              <div className="field-group">
                <label htmlFor="reservationDate">Reservation date</label>
                <div className="input-wrap">
                  <span className="input-icon" aria-hidden="true">
                    ▦
                  </span>
                  <input
                    id="reservationDate"
                    type="date"
                    value={date}
                    min={today}
                    max={maxDate}
                    onChange={(event) => setDate(event.target.value)}
                    required
                    disabled={loading}
                  />
                </div>
                <small className="field-help">
                  Book from today up to one year ahead.
                </small>
              </div>

              <div className="field-group">
                <label htmlFor="guests">Number of guests</label>
                <div className="input-wrap">
                  <span className="input-icon" aria-hidden="true">
                    ♧
                  </span>
                  <input
                    id="guests"
                    type="number"
                    min="1"
                    max="20"
                    step="1"
                    value={guests}
                    onChange={(event) => setGuests(event.target.value)}
                    required
                    disabled={loading}
                  />
                  <span className="input-suffix">people</span>
                </div>
                <small className="field-help">For groups of 1–20 guests.</small>
              </div>

              <div className="field-group">
                <label htmlFor="timeSlot">Preferred time</label>
                <div className="input-wrap">
                  <span className="input-icon" aria-hidden="true">
                    ◷
                  </span>
                  <select
                    id="timeSlot"
                    value={timeSlot}
                    onChange={(event) => setTimeSlot(event.target.value)}
                    required
                    disabled={loading}
                  >
                    {TIME_SLOTS.map((slot) => {
                      const availCount = slotAvailability[slot];
                      const availabilityLabel =
                        availCount === undefined
                          ? ""
                          : availCount === 0
                          ? " — Sold out"
                          : ` — ${availCount} ${
                              availCount === 1 ? "table" : "tables"
                            } left`;
                      return (
                        <option key={slot} value={slot}>
                          {formatTime(slot)}
                          {availabilityLabel}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="occasion">Occasion (optional)</label>
                <div className="input-wrap">
                  <span className="input-icon" aria-hidden="true">
                    ★
                  </span>
                  <select
                    id="occasion"
                    value={occasion}
                    onChange={(event) => setOccasion(event.target.value)}
                    disabled={loading}
                  >
                    {OCCASIONS.map((item) => (
                      <option key={item} value={item}>
                        {item === "None" ? "Regular dining" : item}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="specialRequests">
                  Special requests (optional)
                </label>
                <div className="input-wrap">
                  <span className="input-icon" aria-hidden="true">
                    ✎
                  </span>
                  <input
                    id="specialRequests"
                    type="text"
                    maxLength={200}
                    placeholder="Window seat, Jain food, high chair..."
                    value={specialRequests}
                    onChange={(event) => setSpecialRequests(event.target.value)}
                    disabled={loading}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="book-submit"
                disabled={loading || loadingList}
              >
                {loading ? (
                  <>
                    <span className="button-spinner" />
                    {editingReservation
                      ? "Updating booking…"
                      : "Booking your table…"}
                  </>
                ) : (
                  <>
                    {editingReservation
                      ? "Save changes"
                      : "Confirm reservation"}{" "}
                    <span aria-hidden="true">→</span>
                  </>
                )}
              </button>

              {editingReservation && (
                <button
                  type="button"
                  className="cancel-edit-button"
                  onClick={resetForm}
                  disabled={loading}
                >
                  Cancel editing
                </button>
              )}

              <p className="booking-note">
                <span aria-hidden="true">♧</span> Your table will be assigned
                based on your group size.
              </p>
            </form>
          </section>

          <section id="ud-reservations" className="dashboard-panel reservations-panel">
            <div className="reservations-title-row">
              <div>
                <span className="panel-kicker">YOUR ACTIVITY</span>
                <h2>My reservations</h2>
                <p>All your dining plans, in one place.</p>
              </div>
              <div className="reservation-total">
                <strong>{visibleReservations.length}</strong>
                <span>shown</span>
              </div>
            </div>

            <div className="reservation-toolbar">
              <label htmlFor="reservationStatus">Show</label>
              <select
                id="reservationStatus"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="ACTIVE">Active bookings</option>
                <option value="CANCELLED">Cancelled</option>
                <option value="COMPLETED">Completed</option>
                <option value="ALL">All reservations</option>
              </select>
              <button
                type="button"
                className="refresh-button"
                onClick={fetchMyReservations}
                disabled={loadingList}
                aria-label="Refresh reservations"
                title="Refresh reservations"
              >
                {loadingList ? (
                  <span className="button-spinner button-spinner-dark" />
                ) : (
                  "↻"
                )}
              </button>
            </div>

            {loadingList ? (
              <div className="reservation-loading">
                <Spinner text="Loading your reservations..." />
              </div>
            ) : visibleReservations.length === 0 ? (
              <div className="empty-reservations">
                <div className="empty-illustration" aria-hidden="true">
                  ♧
                </div>
                <h3>No bookings here yet</h3>
                <p>Your reservations will appear here once you book a table.</p>
              </div>
            ) : (
              <div className="reservation-list">
                {visibleReservations.map((reservation) => {
                  const statusClass = String(
                    reservation.status || "unknown"
                  ).toLowerCase();

                  return (
                    <article
                      key={reservation._id}
                      className={`reservation-card reservation-card-${statusClass}`}
                    >
                      <div className="reservation-card-top">
                        <div
                          className="reservation-restaurant-mark"
                          aria-hidden="true"
                        >
                          ♧
                        </div>
                        <div className="reservation-card-name">
                          <h3>
                            Restaurant reservation
                            {reservation.occasion &&
                            reservation.occasion !== "None"
                              ? ` · ${reservation.occasion}`
                              : ""}
                          </h3>
                          <span>
                            Booking ID ·{" "}
                            {String(reservation._id || "")
                              .slice(-8)
                              .toUpperCase()}
                          </span>
                        </div>
                        <span className={`status-pill status-${statusClass}`}>
                          {reservation.status || "UNKNOWN"}
                        </span>
                      </div>

                      <div className="reservation-info-grid">
                        <div className="reservation-info">
                          <span>Date</span>
                          <strong>{formatDate(reservation.date)}</strong>
                        </div>
                        <div className="reservation-info">
                          <span>Time</span>
                          <strong>{formatTime(reservation.timeSlot)}</strong>
                        </div>
                        <div className="reservation-info">
                          <span>Guests</span>
                          <strong>
                            {reservation.guests}{" "}
                            {Number(reservation.guests) === 1
                              ? "guest"
                              : "guests"}
                          </strong>
                        </div>
                        <div className="reservation-info">
                          <span>Table</span>
                          <strong>
                            {reservation.table?.tableNumber ??
                              "Assigned by restaurant"}
                          </strong>
                        </div>
                      </div>

                      {reservation.specialRequests && (
                        <p className="reservation-special-note">
                          <strong>Note:</strong> {reservation.specialRequests}
                        </p>
                      )}

                      {reservation.status === "ACTIVE" && (
                        <div className="reservation-card-actions">
                          <button
                            type="button"
                            className="reschedule-reservation-button"
                            disabled={loading || actionLoadingId !== null}
                            onClick={() => handleStartReschedule(reservation)}
                          >
                            Reschedule / Edit
                          </button>

                          <button
                            type="button"
                            className="cancel-reservation-button"
                            disabled={loading || actionLoadingId !== null}
                            onClick={() =>
                              handleCancelReservation(reservation._id)
                            }
                          >
                            {actionLoadingId === reservation._id ? (
                              <>
                                <span className="button-spinner" /> Cancelling…
                              </>
                            ) : (
                              "Cancel booking"
                            )}
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <footer className="dashboard-footer">
          <span>Made for memorable meals.</span>
          <span>
            Created by <strong>Pranay Kumar</strong> · ReserveDine
          </span>
        </footer>
      </main>
    </div>
  );
}