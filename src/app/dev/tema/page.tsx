import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

function Showcase({ title }: { title: string }) {
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          <Button>Primarno</Button>
          <Button variant="secondary">Sekundarno</Button>
          <Button variant="outline">Obrub</Button>
          <Button variant="ghost">Duh</Button>
          <Badge>Značka</Badge>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`inp-${title}`}>Naziv jela</Label>
          <Input id={`inp-${title}`} placeholder="Čevapi, ćirilica: Ћевапи" />
        </div>
        <Skeleton className="h-6 w-full" />
      </CardContent>
    </Card>
  );
}

export default function ThemeDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="flex flex-1 flex-col gap-6 p-8 md:flex-row">
      <section className="theme-dark flex flex-1 justify-center rounded-xl bg-background p-6 text-foreground">
        <Showcase title="Tamna tema" />
      </section>
      <section className="theme-brand flex flex-1 justify-center rounded-xl p-6">
        <Showcase title="Tema brenda" />
      </section>
      <section className="theme-guest flex flex-1 justify-center rounded-xl p-6">
        <Showcase title="Tema gosta" />
      </section>
    </main>
  );
}
