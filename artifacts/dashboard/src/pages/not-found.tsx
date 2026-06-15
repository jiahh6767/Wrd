import { Card, CardContent } from "@/components/ui/card";
import { TerminalSquare } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex h-[calc(100vh-4rem)] w-full items-center justify-center animate-in fade-in duration-500">
      <Card className="w-full max-w-md border-destructive/20 bg-card">
        <CardContent className="flex flex-col items-center justify-center p-12 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10 mb-6">
            <TerminalSquare className="h-8 w-8 text-destructive" />
          </div>
          <h1 className="text-4xl font-mono font-bold tracking-tight mb-2">404</h1>
          <p className="text-lg text-muted-foreground mb-8">
            Directive unrecognized. The requested node is offline or does not exist.
          </p>
          <Link href="/">
            <Button variant="default" className="font-mono">
              RETURN TO DASHBOARD
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
