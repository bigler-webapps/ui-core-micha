// Pure helpers of the team surfaces.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isValidEmail = (value) => typeof value === 'string' && EMAIL.test(value);

/** The payer, the members and the open invitations each occupy a seat. */
export const occupiedSeats = (team) => 1 + (team?.members?.length ?? 0) + (team?.invitations?.length ?? 0);

/** A team without a numeric `max_members` has no cap. */
export const isFull = (team) => typeof team?.max_members === 'number' && occupiedSeats(team) >= team.max_members;
