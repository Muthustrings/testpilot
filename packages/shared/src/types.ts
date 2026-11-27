export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface DashboardOverview {
  totalProjects: number;
  totalSuites: number;
  totalTestCases: number;
  totalExecutions: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
  avgDurationMs: number;
  browserDistribution: Record<string, number>;
  recentRuns: Array<{
    id: string;
    suiteName: string;
    browser: string;
    status: string;
    totalTests: number;
    passedTests: number;
    failedTests: number;
    durationMs: number | null;
    createdAt: string;
  }>;
}
