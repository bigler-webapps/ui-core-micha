/** The core's error code (`{"detail": "<code>"}`), or null for network failures and other bodies. */
export const errorCode = (error) => {
  const detail = error?.response?.data?.detail;
  return typeof detail === 'string' ? detail : null;
};

export const errorStatus = (error) => error?.response?.status ?? null;
