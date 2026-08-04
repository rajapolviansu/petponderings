import { createApiClientMockModule } from "./createApiClientMock"

vi.mock("../apiClient", () => createApiClientMockModule())
