import { useState } from "react";
import {
  useGetUsageSummary,
  getGetUsageSummaryQueryKey,
} from "@workspace/api-client-react";
import { AdminLayout } from "@/components/admin-layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

const COLORS = ["#10b981", "#6366f1", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];

export default function AdminStatsPage() {
  const [isAuthenticated] = useState(sessionStorage.getItem("admin_auth") === "true");

  const { data: usage, isLoading } = useGetUsageSummary({
    query: { enabled: isAuthenticated, queryKey: getGetUsageSummaryQueryKey() },
  });

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background dark">
        <p className="text-muted-foreground">Access denied. Please log in from the admin panel.</p>
      </div>
    );
  }

  const modelData = usage
    ? Object.entries(usage.messagesByModel).map(([model, count]) => ({
        name: model.replace("gpt-", "").replace(".4", " Ultra").replace(".2", " Pro"),
        count,
      }))
    : [];

  const dailyData = (usage?.dailyMessages ?? []).map((d) => ({
    date: new Date(d.date).toLocaleDateString([], { month: "short", day: "numeric" }),
    messages: d.count,
  }));

  return (
    <AdminLayout>
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight mb-2">Usage Statistics</h1>
          <p className="text-muted-foreground">System usage and performance over time.</p>
        </div>

        {/* Summary Cards */}
        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2].map((i) => <Skeleton key={i} className="h-28 w-full" />)}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Messages</CardDescription>
                <CardTitle className="text-4xl font-bold text-primary">
                  {usage?.totalMessages.toLocaleString() ?? 0}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Conversations</CardDescription>
                <CardTitle className="text-4xl font-bold">
                  {usage?.totalConversations.toLocaleString() ?? 0}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>
        )}

        {/* Daily Messages Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Daily Messages (Last 30 Days)</CardTitle>
            <CardDescription>Message volume over time</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[250px] w-full" />
            ) : dailyData.length === 0 ? (
              <div className="h-[250px] flex items-center justify-center text-muted-foreground">
                No data yet. Start chatting!
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={dailyData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(240 10% 15%)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(240 5% 65%)" }} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(240 5% 65%)" }} />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(240 10% 6%)",
                      border: "1px solid hsl(240 10% 15%)",
                      borderRadius: "8px",
                      color: "hsl(0 0% 98%)",
                    }}
                  />
                  <Bar dataKey="messages" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Model Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Messages by Model</CardTitle>
            <CardDescription>Distribution across AI models</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-[250px] w-full" />
            ) : modelData.length === 0 ? (
              <div className="h-[250px] flex items-center justify-center text-muted-foreground">
                No model data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={modelData}
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    dataKey="count"
                    nameKey="name"
                    label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                    labelLine={false}
                  >
                    {modelData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "hsl(240 10% 6%)",
                      border: "1px solid hsl(240 10% 15%)",
                      borderRadius: "8px",
                      color: "hsl(0 0% 98%)",
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
