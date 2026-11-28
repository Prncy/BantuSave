"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { PageHeader } from "@/components/layout/DashboardShell";
import { useAuth } from "@/context/AuthContext";
import { profileService } from "@/lib/api/services";
import { getApiErrorMessage } from "@/lib/api/errors";
import { User2, Pencil, Save, X, CheckCircle2 } from "lucide-react";
import { StellarTestnetCard } from "@/components/stellar";

const ZAMBIAN_PROVINCES = [
  "Central", "Copperbelt", "Eastern", "Luapula", "Lusaka",
  "Muchinga", "Northern", "North-Western", "Southern", "Western",
];

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const [editing, setEditing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [success, setSuccess] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [form, setForm] = React.useState({
    first_name: user?.firstName ?? "",
    last_name: user?.lastName ?? "",
    phone_number: user?.phoneNumber ?? "",
    city: user?.city ?? "",
    province: user?.province ?? "",
    address: user?.address ?? "",
  });

  const handleEdit = () => {
    setForm({
      first_name: user?.firstName ?? "",
      last_name: user?.lastName ?? "",
      phone_number: user?.phoneNumber ?? "",
      city: user?.city ?? "",
      province: user?.province ?? "",
      address: user?.address ?? "",
    });
    setEditing(true);
    setSuccess(false);
    setError(null);
  };

  const handleCancel = () => {
    setEditing(false);
    setError(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const updated = await profileService.update({
        first_name: form.first_name || undefined,
        last_name: form.last_name || undefined,
        phone_number: form.phone_number || undefined,
        city: form.city || undefined,
        province: form.province || undefined,
        address: form.address || undefined,
      });
      if (setUser) setUser(updated);
      setEditing(false);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 4000);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to update profile. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Profile"
        description="Manage your BantuSave account information."
        actions={
          !editing ? (
            <Button variant="outline" size="sm" onClick={handleEdit}>
              <Pencil className="mr-1.5 h-4 w-4" /> Edit profile
            </Button>
          ) : (
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={handleCancel} disabled={saving}>
                <X className="mr-1.5 h-4 w-4" /> Cancel
              </Button>
              <Button variant="success" size="sm" onClick={handleSave} disabled={saving}>
                <Save className="mr-1.5 h-4 w-4" />
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </div>
          )
        }
      />

      {success && (
        <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Profile updated successfully.
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Identity card */}
        <Card className="lg:col-span-1">
          <CardContent className="flex flex-col items-center gap-4 p-8">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-kwacha to-kwacha-dark text-white">
              <User2 className="h-10 w-10" />
            </div>
            <div className="text-center">
              <div className="text-lg font-bold">
                {user.firstName} {user.lastName}
              </div>
              <div className="text-sm text-muted-foreground">{user.email}</div>
            </div>
            <Badge variant="secondary">{user.role.replace(/_/g, " ")}</Badge>
            <div className="w-full space-y-2 pt-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Country</span>
                <span>{user.country}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Verified</span>
                <span>{user.isVerified ? "Yes" : "No"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Account status</span>
                <Badge variant={user.isActive ? "success" : "destructive"} className="text-[10px]">
                  {user.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Editable details */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Personal details</CardTitle>
            <CardDescription className="text-xs">
              {editing
                ? "Edit your details below and save when done."
                : "Your profile information as stored in BantuSave."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="first_name" className="text-xs">First name</Label>
                {editing ? (
                  <Input
                    id="first_name"
                    value={form.first_name}
                    onChange={(e) => setForm((f) => ({ ...f, first_name: e.target.value }))}
                    disabled={saving}
                  />
                ) : (
                  <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">{user.firstName}</div>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="last_name" className="text-xs">Last name</Label>
                {editing ? (
                  <Input
                    id="last_name"
                    value={form.last_name}
                    onChange={(e) => setForm((f) => ({ ...f, last_name: e.target.value }))}
                    disabled={saving}
                  />
                ) : (
                  <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">{user.lastName}</div>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Email address</Label>
              <div className="rounded-md border bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                {user.email} <span className="ml-2 text-xs">(cannot be changed here)</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone_number" className="text-xs">Phone number</Label>
              {editing ? (
                <Input
                  id="phone_number"
                  value={form.phone_number}
                  onChange={(e) => setForm((f) => ({ ...f, phone_number: e.target.value }))}
                  placeholder="+260 97X XXX XXX"
                  disabled={saving}
                />
              ) : (
                <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
                  {user.phoneNumber || <span className="text-muted-foreground">Not set</span>}
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="city" className="text-xs">City</Label>
                {editing ? (
                  <Input
                    id="city"
                    value={form.city}
                    onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                    placeholder="e.g. Lusaka"
                    disabled={saving}
                  />
                ) : (
                  <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
                    {user.city || <span className="text-muted-foreground">Not set</span>}
                  </div>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="province" className="text-xs">Province</Label>
                {editing ? (
                  <Select
                    id="province"
                    value={form.province}
                    onChange={(e) => setForm((f) => ({ ...f, province: e.target.value }))}
                    disabled={saving}
                  >
                    <option value="">Select province</option>
                    {ZAMBIAN_PROVINCES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </Select>
                ) : (
                  <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
                    {user.province || <span className="text-muted-foreground">Not set</span>}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="address" className="text-xs">Address</Label>
              {editing ? (
                <Input
                  id="address"
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  placeholder="Street address"
                  disabled={saving}
                />
              ) : (
                <div className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
                  {user.address || <span className="text-muted-foreground">Not set</span>}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Stellar Testnet Developer Section */}
        <StellarTestnetCard />
      </div>
    </div>
  );
}

