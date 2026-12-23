import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Upload } from "lucide-react";
import { apiRequest } from "../lib/api";
import type { Listing } from "../lib/types";
import { ALLERGEN_OPTIONS, formatINR, toLocalDateTimeInput } from "../lib/format";
import { ErrorBanner } from "../components/UiStates";

export function ShopListingFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const defaultStart = new Date(Date.now() + 15 * 60 * 1000);
  const defaultEnd = new Date(Date.now() + 3 * 60 * 60 * 1000);
  const defaultUseBy = new Date(Date.now() + 10 * 60 * 60 * 1000);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("BAKERY");
  const [isSurpriseBag, setIsSurpriseBag] = useState(false);
  const [isVeg, setIsVeg] = useState(true);
  const [allergens, setAllergens] = useState<string[]>([]);
  const [originalRupees, setOriginalRupees] = useState("300");
  const [discountedRupees, setDiscountedRupees] = useState("120");
  const [quantityTotal, setQuantityTotal] = useState("4");
  const [pickupStart, setPickupStart] = useState(toLocalDateTimeInput(defaultStart));
  const [pickupEnd, setPickupEnd] = useState(toLocalDateTimeInput(defaultEnd));
  const [useByTime, setUseByTime] = useState(toLocalDateTimeInput(defaultUseBy));
  const [imageUrl, setImageUrl] = useState("");
  const [isActive, setIsActive] = useState(true);

  const [loading, setLoading] = useState(isEdit);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    apiRequest<{ listings: Listing[] }>("/api/shop/listings")
      .then((res) => {
        const found = res.listings.find((item) => item.id === id);
        if (!found) {
          setError("Listing not found");
          return;
        }
        setTitle(found.title);
        setDescription(found.description);
        setCategory(found.category);
        setIsSurpriseBag(found.isSurpriseBag);
        setIsVeg(found.isVeg);
        setAllergens(found.allergens);
        setOriginalRupees(String(found.originalPricePaise / 100));
        setDiscountedRupees(String(found.discountedPricePaise / 100));
        setQuantityTotal(String(found.quantityTotal));
        setPickupStart(toLocalDateTimeInput(new Date(found.pickupStart)));
        setPickupEnd(toLocalDateTimeInput(new Date(found.pickupEnd)));
        setUseByTime(toLocalDateTimeInput(new Date(found.useByTime)));
        setImageUrl(found.imageUrl ?? "");
        setIsActive(found.isActive);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load listing"))
      .finally(() => setLoading(false));
  }, [id]);

  const toggleAllergen = (name: string) => {
    setAllergens((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const res = await apiRequest<{ url: string }>("/api/shop/upload", {
        method: "POST",
        body: formData
      });
      setImageUrl(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const originalPricePaise = Math.round(Number(originalRupees) * 100);
    const discountedPricePaise = Math.round(Number(discountedRupees) * 100);

    try {
      const payload = {
        title,
        description,
        category: isSurpriseBag ? "SURPRISE_BAG" : category,
        isSurpriseBag,
        isVeg,
        allergens,
        originalPricePaise,
        discountedPricePaise,
        quantityTotal: Number(quantityTotal),
        pickupStart: new Date(pickupStart).toISOString(),
        pickupEnd: new Date(pickupEnd).toISOString(),
        useByTime: new Date(useByTime).toISOString(),
        imageUrl: imageUrl || null,
        isActive
      };

      if (isEdit) {
        await apiRequest(`/api/shop/listings/${id}`, {
          method: "PATCH",
          body: JSON.stringify(payload)
        });
      } else {
        await apiRequest("/api/shop/listings", {
          method: "POST",
          body: JSON.stringify(payload)
        });
      }
      navigate("/shop/listings");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save listing");
    } finally {
      setSaving(false);
    }
  };

  const discountedPaisePreview = Math.max(0, Math.round(Number(discountedRupees || 0) * 100));
  const commissionPreview = Math.round(discountedPaisePreview * 0.15);
  const netPreview = discountedPaisePreview - commissionPreview;

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8">
        <div className="h-96 animate-pulse rounded-3xl bg-[#EFE8DC]" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 pt-8 sm:px-6">
      <Link
        to="/shop/listings"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B4332] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to listings
      </Link>

      <div className="mt-4 rounded-3xl border border-[#E5DDD0] bg-white p-6 shadow-sm sm:p-8">
        <h1 className="font-display text-2xl font-extrabold text-[#1F2421]">
          {isEdit ? "Edit listing" : "Create surplus listing"}
        </h1>
        <p className="mt-1 text-sm text-[#5A625E]">
          Set clear pickup windows, allergens, and honest surplus quantities.
        </p>

        {error && (
          <div className="mt-4">
            <ErrorBanner message={error} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label className="block text-sm font-semibold text-[#1F2421]">Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Closing Bakery Surprise Bag"
              className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-3.5 text-sm focus:border-[#1B4332] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#1F2421]">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tell customers what to expect inside this bag."
              className="mt-1.5 w-full rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-3.5 py-2.5 text-sm focus:border-[#1B4332] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-3.5 py-2 text-sm font-semibold text-[#1F2421]">
              <input
                type="checkbox"
                checked={isSurpriseBag}
                onChange={(e) => setIsSurpriseBag(e.target.checked)}
                className="h-4 w-4 accent-[#1B4332]"
              />
              Surprise Bag
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-3.5 py-2 text-sm font-semibold text-[#1F2421]">
              <input
                type="checkbox"
                checked={isVeg}
                onChange={(e) => setIsVeg(e.target.checked)}
                className="h-4 w-4 accent-[#1B4332]"
              />
              Vegetarian
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-3.5 py-2 text-sm font-semibold text-[#1F2421]">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-[#1B4332]"
              />
              Publish immediately
            </label>
          </div>

          {!isSurpriseBag && (
            <div>
              <label className="block text-sm font-semibold text-[#1F2421]">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-3 text-sm focus:border-[#1B4332] focus:outline-none"
              >
                <option value="BAKERY">Bakery</option>
                <option value="CAFE">Café</option>
                <option value="RESTAURANT">Restaurant</option>
                <option value="SWEET_SHOP">Sweet Shop</option>
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-semibold text-[#1F2421]">Original price (₹)</label>
              <input
                type="number"
                required
                min={1}
                step="1"
                value={originalRupees}
                onChange={(e) => setOriginalRupees(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-3.5 text-sm focus:border-[#1B4332] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#1F2421]">Discount price (₹)</label>
              <input
                type="number"
                required
                min={1}
                step="1"
                value={discountedRupees}
                onChange={(e) => setDiscountedRupees(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-3.5 text-sm focus:border-[#1B4332] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#1F2421]">Quantity</label>
              <input
                type="number"
                required
                min={1}
                max={200}
                value={quantityTotal}
                onChange={(e) => setQuantityTotal(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-3.5 text-sm focus:border-[#1B4332] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-between gap-2 rounded-xl bg-[#E8F3EC] px-4 py-2.5 text-xs font-semibold text-[#1B4332]">
            <span>FreshSave 15% commission: {formatINR(commissionPreview)} / bag</span>
            <span>Your payout: {formatINR(netPreview)} / bag</span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-semibold text-[#1F2421]">Pickup starts</label>
              <input
                type="datetime-local"
                required
                value={pickupStart}
                onChange={(e) => setPickupStart(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-2.5 text-xs focus:border-[#1B4332] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#1F2421]">Pickup ends</label>
              <input
                type="datetime-local"
                required
                value={pickupEnd}
                onChange={(e) => setPickupEnd(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-2.5 text-xs focus:border-[#1B4332] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#1F2421]">Use-by time</label>
              <input
                type="datetime-local"
                required
                value={useByTime}
                onChange={(e) => setUseByTime(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-2.5 text-xs focus:border-[#1B4332] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#1F2421]">Allergens</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {ALLERGEN_OPTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleAllergen(item)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    allergens.includes(item)
                      ? "border-amber-400 bg-[#FEF3C7] text-[#92400E]"
                      : "border-[#D8CEBE] bg-[#FAF7F2] text-[#3C443F]"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#1F2421]">Food photo</label>
            <div className="mt-1.5 flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Paste image URL or upload a photo"
                className="h-11 flex-1 rounded-xl border border-[#D8CEBE] bg-[#FAF7F2] px-3.5 text-sm focus:border-[#1B4332] focus:outline-none"
              />
              <label className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#D8CEBE] bg-white px-4 text-sm font-semibold text-[#1B4332] hover:bg-[#E8F3EC]">
                <Upload className="h-4 w-4" />
                {uploading ? "Uploading..." : "Upload"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            </div>
            {imageUrl && (
              <img
                src={imageUrl}
                alt="Preview"
                className="mt-3 h-36 w-full rounded-2xl border border-[#E5DDD0] object-cover"
              />
            )}
          </div>

          <button
            type="submit"
            disabled={saving || uploading}
            className="h-12 w-full rounded-xl bg-[#1B4332] text-sm font-bold text-white hover:bg-[#2D6A4F] disabled:opacity-60"
          >
            {saving ? "Saving..." : isEdit ? "Save changes" : "Publish listing"}
          </button>
        </form>
      </div>
    </div>
  );
}
