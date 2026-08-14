import { createSlice } from "@reduxjs/toolkit";
import {
  buildSafeAuthUser,
  clearAuthSessionStorage,
  isStudentSession,
  persistAuthSession,
  readAuthSession,
  sanitizeAuthSession,
} from "@/utils/auth-session";

const emptyState = Object.freeze({
  accessToken: null,
  payload: null,
  user: null,
  viewingAs: false,
});

const initialState = readAuthSession() || { ...emptyState };

const persistState = (state) => {
  if (!state.accessToken || !state.payload || !state.user) return;

  persistAuthSession({
    accessToken: state.accessToken,
    payload: { ...state.payload },
    user: { ...state.user },
  });
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    beginViewingAs(state) {
      state.accessToken = null;
      state.payload = null;
      state.user = null;
      state.viewingAs = true;
      clearAuthSessionStorage();
    },
    setAuthSession(state, action) {
      const session = sanitizeAuthSession(action.payload);
      if (!session) return;

      state.accessToken = session.accessToken;
      state.payload = session.payload;
      state.user = session.user;
      state.viewingAs = false;
      persistAuthSession(session);
    },
    setViewingAsAuthSession(state, action) {
      const session = action.payload;
      if (session?.accessToken !== null || !isStudentSession(session)) return;

      state.accessToken = null;
      state.payload = { ...session.payload };
      state.user = buildSafeAuthUser(session.user, session.payload);
      state.viewingAs = true;
      clearAuthSessionStorage();
    },
    setUser(state, action) {
      if (!state.payload) return;

      const update = action.payload || {};
      state.user = buildSafeAuthUser(
        {
          ...state.user,
          ...update,
          fullName:
            update.fullName ||
            update.student_full_name ||
            state.user?.fullName,
          email:
            update.email || update.student_email || state.user?.email,
          avatarUrl:
            update.avatarUrl ||
            update.profile_picture ||
            update.student_image_src ||
            state.user?.avatarUrl,
          phone:
            update.phone ||
            update.contact_primary_number ||
            state.user?.phone,
        },
        { ...state.payload }
      );
      persistState(state);
    },
    clearAuthSession(state) {
      state.accessToken = null;
      state.payload = null;
      state.user = null;
      state.viewingAs = false;
      clearAuthSessionStorage();
    },
  },
});

export const {
  beginViewingAs,
  setAuthSession,
  setViewingAsAuthSession,
  setUser,
  clearAuthSession,
} = authSlice.actions;
export const clearUser = clearAuthSession;

export const selectUser = (state) => state?.auth?.user;
export const selectAuthPayload = (state) => state?.auth?.payload;
export const selectAccessToken = (state) => state?.auth?.accessToken;
export const selectIsViewingAs = (state) => Boolean(state?.auth?.viewingAs);
export const selectAuthSession = (state) => state?.auth;

export default authSlice.reducer;
