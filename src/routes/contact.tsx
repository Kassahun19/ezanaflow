import { createFileRoute } from "@tanstack/react-router";
import { Mail } from "lucide-react";
import { useState, type FormEvent } from "react";
import { z } from "zod";

import { PageHero, Section, SiteLayout } from "@/components/site/site-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/contact")({
  head: () =>
    seo(
      "Contact — EzanaFlow",
      "Ask a question, request an Enterprise plan or tell us what you want to automate.",
    ),
  component: ContactPage,
});

const CONTACT_EMAIL = "kmulatu21@gmail.com";

const messageSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name.").max(100),
  email: z.string().trim().email("Please enter a valid email address.").max(255),
  message: z.string().trim().min(1, "Please write a message.").max(2000),
});

function ContactPage() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = messageSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check the form.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error: insertError } = await supabase.from("contact_messages").insert(parsed.data);
    setBusy(false);
    if (insertError) {
      setError("We couldn't send your message. Please email us instead.");
      return;
    }
    setSent(true);
  }

  return (
    <SiteLayout>
      <PageHero
        eyebrow="Contact"
        title="Tell us what you want to automate"
        lead="Questions, Enterprise plans, partnerships — write to us and we'll reply by email."
      />
      <Section>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <h2 className="text-2xl font-semibold">Email us directly</h2>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="mt-4 inline-flex items-center gap-2.5 rounded-xl border border-border bg-card px-4 py-3 font-medium shadow-soft hover:border-primary"
            >
              <Mail className="size-5 text-primary" />
              {CONTACT_EMAIL}
            </a>
          </div>
          {sent ? (
            <div role="status" className="rounded-2xl border border-border bg-card p-8 shadow-soft">
              <h2 className="text-xl font-semibold">Thank you — your message was sent.</h2>
              <p className="mt-2 text-muted-foreground">We'll reply to {form.email.trim()}.</p>
            </div>
          ) : (
            <form
              onSubmit={onSubmit}
              noValidate
              className="grid gap-4 rounded-2xl border border-border bg-card p-6 shadow-soft sm:p-8"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="name">Name</Label>
                  <Input
                    id="name"
                    autoComplete="name"
                    maxLength={100}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    maxLength={255}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="message">Message</Label>
                <Textarea
                  id="message"
                  rows={6}
                  maxLength={2000}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                />
              </div>
              {error ? (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              ) : null}
              <Button type="submit" disabled={busy} className="justify-self-start">
                {busy ? "Sending…" : "Send message"}
              </Button>
            </form>
          )}
        </div>
      </Section>
    </SiteLayout>
  );
}
