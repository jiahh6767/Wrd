import { useListBots, useAddBot, useRemoveBot, getListBotsQueryKey, getGetBotStatusQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Trash2, Bot as BotIcon, KeySquare, Signal, SignalHigh } from "lucide-react";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export function Bots() {
  const queryClient = useQueryClient();
  const { data: botList, isLoading } = useListBots({ query: { refetchInterval: 5000 } });
  const addBot = useAddBot();
  const removeBot = useRemoveBot();
  
  const [token, setToken] = useState("");

  const handleAddBot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) return;
    
    addBot.mutate({ data: { token } }, {
      onSuccess: () => {
        setToken("");
        queryClient.invalidateQueries({ queryKey: getListBotsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetBotStatusQueryKey() });
        toast.success("Worker bot added");
      },
      onError: () => {
        toast.error("Failed to add bot. Check the token.");
      }
    });
  };

  const handleRemoveBot = (index: number) => {
    removeBot.mutate({ index }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListBotsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetBotStatusQueryKey() });
        toast.success(`Worker bot ${index} removed`);
      },
      onError: () => {
        toast.error("Failed to remove bot");
      }
    });
  };

  if (isLoading || !botList) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-[200px]" />
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-[150px]" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[300px] w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Bot Swarm</h1>
        <p className="text-muted-foreground">Manage your primary controller and worker nodes</p>
      </div>

      <div className="grid gap-6 md:grid-cols-12">
        <Card className="md:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeySquare className="h-5 w-5 text-primary" />
              Add Worker Node
            </CardTitle>
            <CardDescription>Deploy a new worker bot using its Discord token.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddBot} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Bot Token</label>
                <Input 
                  type="password" 
                  placeholder="MTI3..." 
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="font-mono text-xs"
                />
              </div>
              <Button type="submit" className="w-full" disabled={addBot.isPending || !token.trim()}>
                <Plus className="h-4 w-4 mr-2" />
                Deploy Worker
              </Button>
            </form>
            
            <div className="mt-8 border-t pt-6 space-y-4">
               <div className="flex items-center justify-between text-sm">
                 <span className="text-muted-foreground">Total Nodes</span>
                 <span className="font-mono font-medium">{botList.totalConfigured}</span>
               </div>
               <div className="flex items-center justify-between text-sm">
                 <span className="text-muted-foreground">Online</span>
                 <span className="font-mono text-green-500 font-medium">{botList.totalOnline}</span>
               </div>
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BotIcon className="h-5 w-5 text-primary" />
              Active Roster
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[80px] text-center">Index</TableHead>
                  <TableHead>Label</TableHead>
                  <TableHead>Tag</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {botList.bots.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center h-24 text-muted-foreground">
                      No bots configured
                    </TableCell>
                  </TableRow>
                ) : (
                  botList.bots.map((bot) => (
                    <TableRow key={bot.index}>
                      <TableCell className="text-center font-mono text-muted-foreground">{bot.index}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 font-medium">
                          {bot.label}
                          {bot.isPrimary && (
                            <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/20">PRIMARY</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-sm text-muted-foreground">
                        {bot.tag || "Unknown"}
                      </TableCell>
                      <TableCell>
                        {bot.online ? (
                          <div className="flex items-center gap-1.5 text-green-500 text-sm font-medium">
                            <SignalHigh className="h-4 w-4" />
                            Online
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-destructive text-sm font-medium">
                            <Signal className="h-4 w-4 opacity-50" />
                            Offline
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {!bot.isPrimary && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            onClick={() => handleRemoveBot(bot.index)}
                            disabled={removeBot.isPending}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
