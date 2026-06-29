import { createSupabaseMockModule } from "./createSupabaseMock"

vi.mock("../supabaseClient", () => createSupabaseMockModule())
