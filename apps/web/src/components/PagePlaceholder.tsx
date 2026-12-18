import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function PagePlaceholder({ title }: { title: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-2xl">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          Halaman ini belum diaktifkan pada iterasi saat ini.
        </p>
      </CardContent>
    </Card>
  );
}
