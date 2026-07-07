"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { 
  Layout, Image as ImageIcon, Users, Plus, Trash2, Save, 
  Loader2, Upload, Globe, CheckCircle2, XCircle, Megaphone
} from "lucide-react"
import { useAuthStore, useWebsiteStore, useStaffStore } from "@/lib/store"
import { uploadToCloudinary } from "@/lib/cloudinary"
import { toast } from "sonner"

export default function WebsiteManagementPage() {
  const { user } = useAuthStore()
  const { 
    welcomeImages, gallery, isLoading: webLoading, 
    fetchWelcomeImages, addWelcomeImage, deleteWelcomeImage,
    fetchGallery, addGalleryItem, deleteGalleryItem,
    updateStaffLiveStatus, subscribe 
  } = useWebsiteStore()
  const { staffList, isLoading: staffLoading, fetchStaff } = useStaffStore()

  const [activeTab, setActiveTab] = useState<'welcome' | 'gallery' | 'staff'>('welcome')
  const [isUploading, setIsUploading] = useState(false)

  // Form states
  const [welcomeForm, setWelcomeForm] = useState({ heading: '', subHeading: '', image: null as File | null })
  const [galleryForm, setGalleryForm] = useState({ eventName: '', heading: '', description: '', image: null as File | null })

  useEffect(() => {
    if (user?.schoolId) {
      fetchWelcomeImages(user.schoolId)
      fetchGallery(user.schoolId)
      fetchStaff(user.schoolId)
      const unsub = subscribe(user.schoolId)
      return () => unsub()
    }
  }, [user?.schoolId])

  const handleAddWelcome = async () => {
    if (!welcomeForm.image || !user?.schoolId) return
    setIsUploading(true)
    try {
      const imageUrl = await uploadToCloudinary(welcomeForm.image)
      const success = await addWelcomeImage(user.schoolId, {
        image_url: imageUrl,
        heading: welcomeForm.heading,
        sub_heading: welcomeForm.subHeading
      })
      if (success) {
        toast.success("Welcome image added successfully")
        setWelcomeForm({ heading: '', subHeading: '', image: null })
      }
    } catch (err) {
      toast.error("Upload failed")
    } finally {
      setIsUploading(false)
    }
  }

  const handleAddGallery = async () => {
    if (!galleryForm.image || !galleryForm.eventName || !user?.schoolId) return
    setIsUploading(true)
    try {
      const imageUrl = await uploadToCloudinary(galleryForm.image)
      const success = await addGalleryItem(user.schoolId, {
        image_url: imageUrl,
        event_name: galleryForm.eventName,
        heading: galleryForm.heading,
        description: galleryForm.description
      })
      if (success) {
        toast.success("Gallery item added successfully")
        setGalleryForm({ eventName: '', heading: '', description: '', image: null })
      }
    } catch (err) {
      toast.error("Upload failed")
    } finally {
      setIsUploading(false)
    }
  }

  const toggleStaffLive = async (profileId: string, currentStatus: boolean) => {
    if (!user?.schoolId) return
    const success = await updateStaffLiveStatus(user.schoolId, profileId, !currentStatus)
    if (success) {
      toast.success(`Staff profile ${!currentStatus ? 'pushed to' : 'removed from'} live website`)
      fetchStaff(user.schoolId) // Refresh staff list
    }
  }

  return (
    <DashboardLayout role="principal">
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black uppercase tracking-tight flex items-center gap-3">
              <Globe className="text-primary" />
              Website Management
            </h1>
            <p className="text-muted-foreground font-medium italic mt-1">
              Control your school's online presence, gallery, and staff profiles.
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 p-1.5 bg-secondary/50 rounded-2xl border w-fit">
          <button
            onClick={() => setActiveTab('welcome')}
            className={`px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${
              activeTab === 'welcome' ? 'bg-primary text-white shadow-lg' : 'hover:bg-primary/10 text-muted-foreground'
            }`}
          >
            Welcome Slider
          </button>
          <button
            onClick={() => setActiveTab('gallery')}
            className={`px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${
              activeTab === 'gallery' ? 'bg-primary text-white shadow-lg' : 'hover:bg-primary/10 text-muted-foreground'
            }`}
          >
            Event Gallery
          </button>
          <button
            onClick={() => setActiveTab('staff')}
            className={`px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${
              activeTab === 'staff' ? 'bg-primary text-white shadow-lg' : 'hover:bg-primary/10 text-muted-foreground'
            }`}
          >
            Staff Profiles
          </button>
        </div>

        {activeTab === 'welcome' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Add Form */}
            <Card className="lg:col-span-1 border-2 border-primary/10">
              <CardHeader>
                <CardTitle className="text-lg font-black uppercase tracking-tight">Add Welcome Image</CardTitle>
                <CardDescription>Upload images for the website's homepage slider.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Heading</label>
                  <input
                    type="text"
                    value={welcomeForm.heading}
                    onChange={(e) => setWelcomeForm({...welcomeForm, heading: e.target.value})}
                    placeholder="e.g. Welcome to FGS"
                    className="w-full px-4 py-3 rounded-xl border bg-secondary/30 font-bold text-sm outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Sub-Heading</label>
                  <input
                    type="text"
                    value={welcomeForm.subHeading}
                    onChange={(e) => setWelcomeForm({...welcomeForm, subHeading: e.target.value})}
                    placeholder="e.g. Empowering Young Minds"
                    className="w-full px-4 py-3 rounded-xl border bg-secondary/30 font-bold text-sm outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Image File</label>
                  <div className="relative h-40 border-2 border-dashed border-primary/20 rounded-2xl flex flex-col items-center justify-center gap-2 bg-primary/5 hover:bg-primary/10 transition-colors cursor-pointer overflow-hidden group">
                    {welcomeForm.image ? (
                      <div className="absolute inset-0">
                        <img src={URL.createObjectURL(welcomeForm.image)} alt="Welcome preview" className="w-full h-full object-contain bg-secondary/30" />
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <Upload className="text-white" />
                        </div>
                      </div>
                    ) : (
                      <>
                        <ImageIcon className="text-primary/40" size={32} />
                        <span className="text-xs font-bold text-muted-foreground uppercase">Click to browse</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setWelcomeForm({...welcomeForm, image: e.target.files?.[0] || null})}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                  </div>
                </div>
                <button
                  disabled={isUploading || !welcomeForm.image}
                  onClick={handleAddWelcome}
                  className="w-full py-4 rounded-2xl bg-primary text-white font-black uppercase tracking-widest text-xs shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 disabled:scale-100 flex items-center justify-center gap-2"
                >
                  {isUploading ? <Loader2 className="animate-spin" size={18} /> : <Plus size={18} />}
                  Add to Website
                </button>
              </CardContent>
            </Card>

            {/* List */}
            <div className="lg:col-span-2 space-y-4">
              <h3 className="text-lg font-black uppercase tracking-tight ml-2">Current Slider Images</h3>
              {webLoading ? (
                <div className="py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" size={40} /></div>
              ) : welcomeImages.length === 0 ? (
                <div className="py-20 text-center border-2 border-dashed rounded-3xl opacity-40">
                  <ImageIcon size={48} className="mx-auto mb-4" />
                  <p className="font-bold italic">No welcome images added yet.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {welcomeImages.map((img: any) => (
                    <Card key={img.id} className="overflow-hidden group border-2 border-border/40 hover:border-primary/40 transition-all">
                      <div className="relative h-48">
                        <img src={img.image_url} alt={img.heading || "Welcome image"} loading="lazy" decoding="async" className="w-full h-full object-contain bg-secondary/40" />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-4 flex flex-col justify-end">
                          <h4 className="text-white font-black text-lg leading-tight">{img.heading}</h4>
                          <p className="text-white/70 text-xs font-bold">{img.sub_heading}</p>
                        </div>
                        <button
                          onClick={() => deleteWelcomeImage(user?.schoolId, img.id)}
                          className="absolute top-2 right-2 p-2 rounded-xl bg-red-500 text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity hover:scale-110 active:scale-90"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'gallery' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Add Gallery Form */}
            <Card className="lg:col-span-1 border-2 border-primary/10">
              <CardHeader>
                <CardTitle className="text-lg font-black uppercase tracking-tight">Add Gallery Event</CardTitle>
                <CardDescription>Add event-wise photos to your website gallery.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Event Name</label>
                  <input
                    type="text"
                    value={galleryForm.eventName}
                    onChange={(e) => setGalleryForm({...galleryForm, eventName: e.target.value})}
                    placeholder="e.g. Annual Day 2026"
                    className="w-full px-4 py-3 rounded-xl border bg-secondary/30 font-bold text-sm outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Heading</label>
                  <input
                    type="text"
                    value={galleryForm.heading}
                    onChange={(e) => setGalleryForm({...galleryForm, heading: e.target.value})}
                    placeholder="Photo title"
                    className="w-full px-4 py-3 rounded-xl border bg-secondary/30 font-bold text-sm outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Description</label>
                  <textarea
                    value={galleryForm.description}
                    onChange={(e) => setGalleryForm({...galleryForm, description: e.target.value})}
                    placeholder="Brief detail about the photo..."
                    className="w-full px-4 py-3 rounded-xl border bg-secondary/30 font-bold text-sm outline-none focus:ring-2 focus:ring-primary/20 min-h-[100px]"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-muted-foreground ml-1">Image File</label>
                  <div className="relative h-40 border-2 border-dashed border-primary/20 rounded-2xl flex flex-col items-center justify-center gap-2 bg-primary/5 hover:bg-primary/10 transition-colors cursor-pointer overflow-hidden group">
                    {galleryForm.image ? (
                      <div className="absolute inset-0">
                        <img src={URL.createObjectURL(galleryForm.image)} alt="Gallery preview" className="w-full h-full object-contain bg-secondary/30" />
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <Upload className="text-white" />
                        </div>
                      </div>
                    ) : (
                      <>
                        <ImageIcon className="text-primary/40" size={32} />
                        <span className="text-xs font-bold text-muted-foreground uppercase">Click to browse</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setGalleryForm({...galleryForm, image: e.target.files?.[0] || null})}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                  </div>
                </div>
                <button
                  disabled={isUploading || !galleryForm.image || !galleryForm.eventName}
                  onClick={handleAddGallery}
                  className="w-full py-4 rounded-2xl bg-primary text-white font-black uppercase tracking-widest text-xs shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 disabled:scale-100 flex items-center justify-center gap-2"
                >
                  {isUploading ? <Loader2 className="animate-spin" size={18} /> : <Plus size={18} />}
                  Post to Gallery
                </button>
              </CardContent>
            </Card>

            {/* List */}
            <div className="lg:col-span-2 space-y-4">
              <h3 className="text-lg font-black uppercase tracking-tight ml-2">Event Gallery</h3>
              {webLoading ? (
                <div className="py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" size={40} /></div>
              ) : gallery.length === 0 ? (
                <div className="py-20 text-center border-2 border-dashed rounded-3xl opacity-40">
                  <ImageIcon size={48} className="mx-auto mb-4" />
                  <p className="font-bold italic">Gallery is empty.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {gallery.map((item: any) => (
                    <Card key={item.id} className="overflow-hidden group border-2 border-border/40 hover:border-primary/40 transition-all">
                      <div className="relative h-48">
                        <img src={item.image_url} alt={item.heading || item.event_name || "Gallery image"} loading="lazy" decoding="async" className="w-full h-full object-contain bg-secondary/40" />
                        <div className="absolute top-2 left-2 px-3 py-1 bg-primary text-white rounded-lg text-[10px] font-black uppercase tracking-wider shadow-lg">
                          {item.event_name}
                        </div>
                        <button
                          onClick={() => deleteGalleryItem(user?.schoolId, item.id)}
                          className="absolute top-2 right-2 p-2 rounded-xl bg-red-500 text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity hover:scale-110 active:scale-90"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <CardContent className="p-4 bg-card">
                        <h4 className="font-black text-sm uppercase leading-tight mb-1">{item.heading}</h4>
                        <p className="text-xs text-muted-foreground font-medium line-clamp-2">{item.description}</p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'staff' && (
          <div className="space-y-6">
            <div className="p-6 bg-primary/5 border border-primary/10 rounded-3xl flex items-center gap-6">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
                <Users size={32} />
              </div>
              <div>
                <h3 className="text-xl font-black uppercase tracking-tight">Staff live Status</h3>
                <p className="text-sm text-muted-foreground font-medium italic">
                  Select which teachers and assistant teachers should be visible on the public website.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {staffLoading ? (
                <div className="col-span-full py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" size={40} /></div>
              ) : staffList.filter((s: any) => s.role === 'teacher' || s.role === 'assistant').length === 0 ? (
                <div className="col-span-full py-20 text-center border-2 border-dashed rounded-3xl opacity-40">
                  <Users size={48} className="mx-auto mb-4" />
                  <p className="font-bold italic">No teachers or assistants found.</p>
                </div>
              ) : staffList.filter((s: any) => s.role === 'teacher' || s.role === 'assistant').map((staff: any) => (
                <Card key={staff.id} className={`overflow-hidden border-2 transition-all ${staff.is_live_on_website ? 'border-primary/50 ring-2 ring-primary/10 shadow-lg' : 'border-border/40 opacity-80'}`}>
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-secondary flex items-center justify-center text-primary font-black text-lg shadow-inner shrink-0 overflow-hidden">
                      {staff.avatar_url ? (
                        <img src={staff.avatar_url} alt={staff.full_name} loading="lazy" decoding="async" className="w-full h-full object-contain bg-secondary/40" />
                      ) : (
                        staff.full_name[0]
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-black text-xs uppercase truncate leading-tight">{staff.full_name}</h4>
                      <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">{staff.role}</p>
                    </div>
                    <button
                      onClick={() => toggleStaffLive(staff.id, staff.is_live_on_website)}
                      className={`p-2 rounded-xl transition-all active:scale-90 ${
                        staff.is_live_on_website ? 'bg-primary text-white' : 'bg-secondary text-muted-foreground hover:bg-primary/10 hover:text-primary'
                      }`}
                    >
                      {staff.is_live_on_website ? <CheckCircle2 size={18} /> : <Globe size={18} />}
                    </button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
