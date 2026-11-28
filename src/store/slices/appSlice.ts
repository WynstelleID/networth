import { createSlice } from "@reduxjs/toolkit"
import { hydrate } from "../actions"

/** Runtime-only flags. Never persisted. */
const appSlice = createSlice({
  name: "app",
  initialState: { hydrated: false },
  reducers: {},
  extraReducers: (b) => {
    b.addCase(hydrate, () => ({ hydrated: true }))
  },
})

export default appSlice.reducer
