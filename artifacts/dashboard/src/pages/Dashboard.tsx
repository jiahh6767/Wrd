import { useGetBotStatus, useSetInviteLink, useSetCustomMessage, useStartCampaignApi, useStopCampaignApi, getGetBotStatusQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Play, Square, Users, MessageSquare, Link as LinkIcon, AlertTriangle, Activity } from "lucide-react";
import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

export function Dashboard() {
  const queryClient = useQueryClient();
  const { data: status, isLoading } = useGetBotStatus({ query: { refetchInterval: 3000 } });
  const startCampaign = useStartCampaignApi();
  const stopCampaign = useStopCampaignApi();
  const setInviteLink = useSetInviteLink();
  const setCustomMessage = useSetCustomMessage();

  const [inviteLink, setInviteLinkInput] = useState("");
  const [customMessage, setCustomMessageInput] = useState("");

  useEffect(() => {
    if (status) {
      if (status.inviteLink) setInviteLinkInput(status.inviteLink);
      if (status.customMessage) setCustomMessageInput(status.customMessage);
    }
  }, [status?.inviteLink, status?.customMessage]);

  const handleStart = () => {
    startCampaign.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetBotStatusQueryKey() });
        toast.success("Campaign started successfully.");
      },
      onError: (err) => {
        toast.error("Failed to start campaign");
      }
    });
  };

  const handleStop = () => {
    stopCampaign.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetBotStatusQueryKey() });
        toast.success("Campaign stopped.");
      },
      onError: () => {
        toast.error("Failed to stop campaign");
      }
    });
  };

  const handleSaveInvite = () => {
    setInviteLink.mutate({ data: { link: inviteLink } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetBotStatusQueryKey() });
        toast.success("Invite link updated.");
      }
    });
  };

  const handleSaveMessage = () => {
    setCustomMessage.mutate({ data: { message: customMessage } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetBotStatusQueryKey() });
        toast.success("Custom message updated.");
      }
    });
  };

  if (isLoading || !status) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <Skeleton className="h-8 w-[200px]" />
          <Skeleton className="h-10 w-[150px]" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-32 w-full" />)}
        </div>
      </div>
    );
  }

  const { campaign, bots } = status;
  const isRunning = campaign.status === "running";

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Command Center</h1>
          <p className="text-muted-foreground">Manage multi-bot DM operations</p>
        </div>
        <div className="flex items-center gap-2">
          {isRunning ? (
            <Button 
              variant="destructive" 
              size="lg" 
              onClick={handleStop}
              disabled={stopCampaign.isPending}
              className="w-full sm:w-auto font-bold tracking-wide"
            >
              <Square className="mr-2 h-4 w-4" fill="currentColor" />
              HALT CAMPAIGN
            </Button>
          ) : (
            <Button 
              variant="default" 
              size="lg" 
              onClick={handleStart}
              disabled={startCampaign.isPending || bots.totalOnline === 0}
              className="w-full sm:w-auto font-bold tracking-wide bg-primary text-primary-foreground hover:bg-primary/90"
            >
              <Play className="mr-2 h-4 w-4" fill="currentColor" />
              INITIATE CAMPAIGN
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium tracking-wider uppercase text-muted-foreground">Status</CardTitle>
            <Activity className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold uppercase">{campaign.status}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {campaign.startedAt ? `Started ${formatDistanceToNow(new Date(campaign.startedAt))} ago` : 'Standing by'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium tracking-wider uppercase text-muted-foreground">Total Sent</CardTitle>
            <MessageSquare className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-500">{campaign.sent}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Out of {campaign.total} queued
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium tracking-wider uppercase text-muted-foreground">Active Bots</CardTitle>
            <Users className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{bots.totalOnline}</div>
            <p className="text-xs text-muted-foreground mt-1">
              / {bots.totalConfigured} configured
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium tracking-wider uppercase text-muted-foreground">Failed / Skipped</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{campaign.failed} / <span className="text-muted-foreground">{campaign.skipped}</span></div>
            <p className="text-xs text-muted-foreground mt-1">
              Delivery exceptions
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <LinkIcon className="h-5 w-5 text-primary" />
              Target Invite Link
            </CardTitle>
            <CardDescription>The server invite URL to be sent in the DM.</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-center">
            <div className="flex gap-2">
              <Input 
                placeholder="https://discord.gg/..." 
                value={inviteLink}
                onChange={(e) => setInviteLinkInput(e.target.value)}
                className="font-mono"
              />
              <Button onClick={handleSaveInvite} disabled={setInviteLink.isPending || inviteLink === status.inviteLink}>
                Save
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" />
              Custom Message
            </CardTitle>
            <CardDescription>Optional text prepended before the invite link.</CardDescription>
          </CardHeader>
          <CardContent className="flex-1">
            <div className="space-y-4">
              <Textarea 
                placeholder="Hey, check out this server..." 
                value={customMessage}
                onChange={(e) => setCustomMessageInput(e.target.value)}
                className="min-h-[100px] resize-none"
              />
              <div className="flex justify-end">
                <Button onClick={handleSaveMessage} disabled={setCustomMessage.isPending || customMessage === status.customMessage}>
                  Save Message
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
