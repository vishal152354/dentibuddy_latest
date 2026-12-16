/** Mongoose-document -> plain-JSON shaping for API responses. Pure given a plain-ish
 *  input object, so these are unit-testable without a database connection. */

export function fmtDentist(d: any) {
  return {
    id: d._id.toString(), name: d.name, specialty: d.specialty,
    clinic_name: d.clinic_name, city: d.city, address: d.address, pincode: d.pincode ?? '',
    bio: d.bio, rating: d.rating, num_reviews: d.num_reviews ?? 0, experience_years: d.experience_years,
    consultation_fee: d.consultation_fee, available_today: d.available_today,
    phone: d.phone, user_id: d.user_id?.toString() ?? null,
  };
}

export function fmtAppt(a: any) {
  const child = a.child_id as any;
  const dentist = a.dentist_id as any;
  return {
    id: a._id.toString(),
    parent_id: a.parent_id?.toString(),
    child_id: child?._id?.toString() ?? a.child_id?.toString(),
    dentist_id: dentist?._id?.toString() ?? a.dentist_id?.toString(),
    appointment_date: a.appointment_date,
    appointment_time: a.appointment_time,
    reason: a.reason,
    status: a.status,
    is_emergency: a.is_emergency ?? false,
    decline_reason: a.decline_reason ?? null,
    created_at: a.createdAt,
    children: child?._id ? { name: child.name, avatar_emoji: child.avatar_emoji } : null,
    dentists: dentist?._id ? { name: dentist.name, clinic_name: dentist.clinic_name, city: dentist.city } : null,
  };
}

export function fmtNotification(n: any) {
  return {
    id: n._id.toString(), type: n.type, title: n.title, body: n.body, link: n.link,
    read: !!n.read_at, created_at: n.createdAt,
  };
}
