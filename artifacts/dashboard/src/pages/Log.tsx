import { useGetLog, GetLogFilter } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { useState } from "react";
import { TerminalSquare, Filter } from "lucide-react";

export function Log() {
  const [filter, setFilter] = useState<GetLogFilter>(GetLogFilter.all);
  const { data: logData, isLoading } = useGetLog({ filter, limit: 100 }, { query: { refetchInterval: 3000 } });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "sent":
        return <Badge className="bg-green-500/10 text-green-500 border-green-500/20 hover:bg-green-500/20 shadow-none rounded-sm px-2">SENT</Badge>;
      case "skipped":
        return <Badge variant="secondary" className="shadow-none rounded-sm px-2 text-muted-foreground">SKIPPED</Badge>;
      case "failed":
        return <Badge variant="destructive" className="shadow-none rounded-sm px-2 bg-destructive/10 text-destructive hover:bg-destructive/20">FAILED</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 h-full flex flex-col">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Operation Log</h1>
          <p className="text-muted-foreground">Real-time stream of DM delivery events</p>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground font-mono bg-card px-3 py-1.5 rounded-md border">
            <Filter className="h-4 w-4" />
            <span>Filter</span>
          </div>
          <Select value={filter} onValueChange={(v) => setFilter(v as GetLogFilter)}>
            <SelectTrigger className="w-[140px] font-mono text-sm">
              <SelectValue placeholder="All events" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">ALL</SelectItem>
              <SelectItem value="sent">SENT</SelectItem>
              <SelectItem value="skipped">SKIPPED</SelectItem>
              <SelectItem value="failed">FAILED</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Card className="bg-card">
          <CardContent className="p-4 flex flex-col justify-center items-center text-center">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Total Events</div>
            <div className="text-2xl font-mono">{isLoading ? "-" : logData?.total}</div>
          </CardContent>
        </Card>
        <Card className="bg-card">
          <CardContent className="p-4 flex flex-col justify-center items-center text-center">
            <div className="text-xs font-semibold text-green-500 uppercase tracking-wider mb-1">Sent</div>
            <div className="text-2xl font-mono text-green-500">{isLoading ? "-" : logData?.sent}</div>
          </CardContent>
        </Card>
        <Card className="bg-card">
          <CardContent className="p-4 flex flex-col justify-center items-center text-center">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Skipped</div>
            <div className="text-2xl font-mono">{isLoading ? "-" : logData?.skipped}</div>
          </CardContent>
        </Card>
        <Card className="bg-card">
          <CardContent className="p-4 flex flex-col justify-center items-center text-center">
            <div className="text-xs font-semibold text-destructive uppercase tracking-wider mb-1">Failed</div>
            <div className="text-2xl font-mono text-destructive">{isLoading ? "-" : logData?.failed}</div>
          </CardContent>
        </Card>
      </div>

      <Card className="flex-1 flex flex-col min-h-[500px]">
        <CardHeader className="py-4 border-b bg-muted/30">
          <CardTitle className="text-sm font-mono flex items-center gap-2">
            <TerminalSquare className="h-4 w-4" />
            /var/log/nexus/dm.log
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 flex-1 overflow-auto relative">
          {isLoading ? (
            <div className="p-4 space-y-4">
              {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : (
            <Table>
              <TableHeader className="sticky top-0 bg-card z-10">
                <TableRow className="hover:bg-transparent border-b">
                  <TableHead className="w-[180px] font-mono text-xs">TIMESTAMP</TableHead>
                  <TableHead className="w-[100px] font-mono text-xs">STATUS</TableHead>
                  <TableHead className="w-[80px] font-mono text-xs text-center">NODE</TableHead>
                  <TableHead className="font-mono text-xs">TARGET</TableHead>
                  <TableHead className="font-mono text-xs text-right">DETAILS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logData?.entries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-32 text-center text-muted-foreground font-mono text-sm">
                      No matching log entries found
                    </TableCell>
                  </TableRow>
                ) : (
                  logData?.entries.map((entry, i) => (
                    <TableRow key={i} className="group hover:bg-muted/50 transition-colors border-b/50">
                      <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                        {format(new Date(entry.time), "yyyy-MM-dd HH:mm:ss.SSS")}
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(entry.status)}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className="font-mono text-[10px] bg-primary/5 text-primary border-primary/20">
                          #{entry.botIndex}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium text-sm">{entry.username}</span>
                          <span className="text-[10px] font-mono text-muted-foreground">{entry.userId}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs max-w-[200px] truncate text-muted-foreground">
                        {entry.error ? (
                          <span className="text-destructive/80">{entry.error}</span>
                        ) : (
                          <span className="opacity-0 group-hover:opacity-100 transition-opacity">-</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
