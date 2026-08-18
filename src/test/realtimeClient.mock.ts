import { createRealtimeClientMockModule } from "./createRealtimeClientMock"

vi.mock("../realtimeClient", () => createRealtimeClientMockModule())
