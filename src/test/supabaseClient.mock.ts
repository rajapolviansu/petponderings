import { vi } from "vitest"
import { createSupabaseMockModule } from "./createSupabaseMock"

vi.mock("../supabaseClient", () => createSupabaseMockModule())
