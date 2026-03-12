import { configureStore, createSlice, PayloadAction } from "@reduxjs/toolkit";

// ── Auth slice ────────────────────────────────────────────────────────────
interface AuthState {
  userId: string | null;
  email: string | null;
  nickname: string | null;
  role: string;
  planType: string;
  onboardingDone: boolean;
  totalPoints: number;
  accessToken: string | null;
}

const authSlice = createSlice({
  name: "auth",
  initialState: {
    userId: null,
    email: null,
    nickname: null,
    role: "USER",
    planType: "FREE",
    onboardingDone: false,
    totalPoints: 0,
    accessToken: null,
  } as AuthState,
  reducers: {
    setUser(state, action: PayloadAction<Partial<AuthState>>) {
      return { ...state, ...action.payload };
    },
    clearUser() {
      return {
        userId: null, email: null, nickname: null,
        role: "USER", planType: "FREE", onboardingDone: false,
        totalPoints: 0, accessToken: null,
      };
    },
    addPoints(state, action: PayloadAction<number>) {
      state.totalPoints += action.payload;
    },
  },
});

// ── Contests slice ────────────────────────────────────────────────────────
interface Contest {
  contestId: string;
  title: string;
  category: string;
  organizer: string;
  deadline: string;
  aiFraudScore: number;
  status: string;
  viewCount: number;
}

interface ContestsState {
  list: Contest[];
  total: number;
  loading: boolean;
  selectedContest: Contest | null;
}

const contestsSlice = createSlice({
  name: "contests",
  initialState: {
    list: [],
    total: 0,
    loading: false,
    selectedContest: null,
  } as ContestsState,
  reducers: {
    setContests(state, action: PayloadAction<{ content: Contest[]; totalElements: number }>) {
      state.list = action.payload.content;
      state.total = action.payload.totalElements;
    },
    setLoading(state, action: PayloadAction<boolean>) {
      state.loading = action.payload;
    },
    setSelectedContest(state, action: PayloadAction<Contest>) {
      state.selectedContest = action.payload;
    },
  },
});

// ── Prediction slice ──────────────────────────────────────────────────────
interface PredictionResult {
  contestId: string;
  probability: number;
  isColdStart: boolean;
  dimensionScores: {
    gpa: number;
    language: number;
    awards: number;
    activities: number;
    certificates: number;
  };
}

const predictionSlice = createSlice({
  name: "prediction",
  initialState: null as PredictionResult | null,
  reducers: {
    setPrediction(_state, action: PayloadAction<PredictionResult>) {
      return action.payload;
    },
    clearPrediction() {
      return null;
    },
  },
});

export const { setUser, clearUser, addPoints } = authSlice.actions;
export const { setContests, setLoading, setSelectedContest } = contestsSlice.actions;
export const { setPrediction, clearPrediction } = predictionSlice.actions;

export const store = configureStore({
  reducer: {
    auth: authSlice.reducer,
    contests: contestsSlice.reducer,
    prediction: predictionSlice.reducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
