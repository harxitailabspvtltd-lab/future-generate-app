"use client"

import { useState, useEffect } from "react"
import DashboardLayout from "@/components/dashboard/dashboard-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Box, Plus, Search, Filter, History, ShoppingCart, Truck, AlertTriangle, CheckCircle2, Loader2, Download, Settings, Trash2, Save, FileText, Layers, Tag, BarChart3, X } from "lucide-react"
import { useInventoryStore, useAuthStore } from "@/lib/store"
import { toast } from "sonner"

export default function InventoryManagementPage() {
  const { user } = useAuthStore()
  const { items, categories, vendors, isLoading, fetchItems, fetchCategories, fetchVendors, addItem, updateStock, addPurchase, subscribe } = useInventoryStore()

  const [activeTab, setActiveTab] = useState<'inventory' | 'purchases' | 'vendors'>('inventory')
  const [selectedCategory, setSelectedCategory] = useState("all")
  const [search, setSearch] = useState("")
  const [showAddModal, setShowAddModal] = useState(false)
  
  // Forms
  const [itemData, setItemData] = useState({ name: "", categoryId: "", code: "", type: "Asset", minStock: 5, unit: "pcs" })

  useEffect(() => {
    if (user?.schoolId) {
      fetchItems(user.schoolId)
      fetchCategories(user.schoolId)
      fetchVendors(user.schoolId)
      const unsub = subscribe(user.schoolId)
      return () => unsub()
    }
  }, [user?.schoolId])

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.schoolId) return
    const success = await addItem(user.schoolId, {
      item_name: itemData.name,
      category_id: itemData.categoryId,
      item_code: itemData.code,
      item_type: itemData.type,
      min_stock_level: itemData.minStock,
      unit: itemData.unit
    })
    if (success) {
      toast.success("Item added to inventory")
      setShowAddModal(false)
    }
  }

  const filtered = items.filter(i => {
    const matchesCat = selectedCategory === "all" || i.category_id === selectedCategory
    const matchesSearch = i.item_name.toLowerCase().includes(search.toLowerCase()) || i.item_code?.toLowerCase().includes(search.toLowerCase())
    return matchesCat && matchesSearch
  })

  return (
    <DashboardLayout role="principal">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight text-foreground">Inventory & Assets</h1>
            <p className="text-sm text-muted-foreground font-medium italic">Monitor School Supplies, Furniture & IT Assets</p>
          </div>
          <div className="flex items-center gap-2">
             <button className="flex items-center gap-2 px-4 py-2.5 bg-secondary text-foreground text-xs font-black uppercase rounded-xl hover:bg-secondary/80 transition-all">
                <Download size={14} /> Audit Log
             </button>
             <button onClick={() => setShowAddModal(true)} className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white text-xs font-black uppercase rounded-xl hover:opacity-90 transition-all shadow-lg">
                <Plus size={14} /> New Item
             </button>
          </div>
        </div>

        {/* Overview Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
           {[
             { label: "Total Assets", value: items.filter(i => i.item_type === 'Asset').length, icon: Box, color: "text-blue-600", bg: "bg-blue-50" },
             { label: "Consumables", value: items.filter(i => i.item_type === 'Consumable').length, icon: Layers, color: "text-emerald-600", bg: "bg-emerald-50" },
             { label: "Low Stock Alert", value: items.filter(i => i.available_quantity <= i.min_stock_level).length, icon: AlertTriangle, color: "text-red-600", bg: "bg-red-50" },
             { label: "Purchase Volume", value: "₹ 0", icon: ShoppingCart, color: "text-purple-600", bg: "bg-purple-50" },
           ].map((stat, i) => (
             <Card key={i} className="border-none shadow-sm">
               <CardContent className="p-6 flex items-center gap-4">
                 <div className={`p-3 rounded-2xl ${stat.bg} ${stat.color}`}>
                   <stat.icon size={24} />
                 </div>
                 <div>
                   <p className="text-2xl font-black">{stat.value}</p>
                   <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{stat.label}</p>
                 </div>
               </CardContent>
             </Card>
           ))}
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b bg-card rounded-t-2xl overflow-x-auto no-scrollbar">
          {[
            { id: "inventory", label: "Stock Registry", icon: Box },
            { id: "purchases", label: "Purchase History", icon: ShoppingCart },
            { id: "vendors", label: "Supplier List", icon: Truck },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-6 py-4 text-xs font-black uppercase tracking-tighter transition-all border-b-2 whitespace-nowrap ${
                activeTab === tab.id 
                  ? "border-primary text-primary bg-primary/5" 
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <tab.icon size={14} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Inventory View */}
        {activeTab === 'inventory' && (
           <div className="space-y-6">
              <div className="flex flex-col sm:flex-row gap-4">
                 <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
                    <input 
                       type="text" 
                       placeholder="Search items by name or code..." 
                       value={search} 
                       onChange={e => setSearch(e.target.value)}
                       className="w-full pl-10 pr-4 py-3 rounded-xl border bg-card outline-none focus:ring-2 focus:ring-primary/20 text-sm font-bold"
                    />
                 </div>
                 <select 
                    value={selectedCategory} 
                    onChange={e => setSelectedCategory(e.target.value)}
                    className="px-4 py-2 rounded-xl border bg-card text-xs font-black uppercase outline-none"
                 >
                    <option value="all">All Categories</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.category_name}</option>)}
                 </select>
              </div>

              <Card className="border-none shadow-sm overflow-hidden">
                 <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                       <thead className="bg-muted/50 text-muted-foreground font-black uppercase text-[10px] border-b">
                          <tr>
                             <th className="px-6 py-4">Item Name / Code</th>
                             <th className="px-6 py-4">Category</th>
                             <th className="px-6 py-4 text-center">Available Stock</th>
                             <th className="px-6 py-4">Type</th>
                             <th className="px-6 py-4">Status</th>
                             <th className="px-6 py-4 text-center">Action</th>
                          </tr>
                       </thead>
                       <tbody className="divide-y">
                          {isLoading ? (
                             <tr><td colSpan={6} className="py-20 text-center"><Loader2 className="animate-spin mx-auto text-primary" /></td></tr>
                          ) : filtered.length === 0 ? (
                             <tr><td colSpan={6} className="py-20 text-center text-muted-foreground font-bold italic tracking-widest uppercase">No inventory items found</td></tr>
                          ) : filtered.map(item => (
                             <tr key={item.id} className="hover:bg-muted/30 transition-colors group">
                                <td className="px-6 py-4">
                                   <p className="font-bold uppercase tracking-tight">{item.item_name}</p>
                                   <p className="text-[9px] font-black text-primary">{item.item_code || 'NO-CODE'}</p>
                                </td>
                                <td className="px-6 py-4 text-xs font-medium text-muted-foreground">
                                   {categories.find(c => c.id === item.category_id)?.category_name || "General"}
                                </td>
                                <td className="px-6 py-4 text-center font-black">
                                   <span className={item.available_quantity <= item.min_stock_level ? 'text-red-600' : 'text-foreground'}>
                                      {item.available_quantity} {item.unit}
                                   </span>
                                </td>
                                <td className="px-6 py-4">
                                   <span className="px-2 py-0.5 bg-secondary rounded text-[9px] font-black uppercase">{item.item_type}</span>
                                </td>
                                <td className="px-6 py-4">
                                   {item.available_quantity <= item.min_stock_level ? 
                                      <span className="flex items-center gap-1 text-[9px] font-black uppercase text-red-600"><AlertTriangle size={10} /> Low Stock</span> :
                                      <span className="flex items-center gap-1 text-[9px] font-black uppercase text-emerald-600"><CheckCircle2 size={10} /> Healthy</span>
                                   }
                                </td>
                                <td className="px-6 py-4 text-center">
                                   <button className="p-2 hover:bg-primary/10 text-primary rounded-lg transition-all"><Settings size={16} /></button>
                                </td>
                             </tr>
                          ))}
                       </tbody>
                    </table>
                 </div>
              </Card>
           </div>
        )}

        {/* Vendors View */}
        {activeTab === 'vendors' && (
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in duration-300">
              {vendors.map(vendor => (
                 <Card key={vendor.id} className="group hover:border-primary transition-all overflow-hidden flex flex-col">
                    <CardHeader className="bg-muted/30 border-b p-5">
                       <div className="flex items-center justify-between">
                          <CardTitle className="text-lg font-black tracking-tight">{vendor.vendor_name}</CardTitle>
                          <Truck size={18} className="text-primary opacity-50" />
                       </div>
                       <p className="text-[10px] font-bold text-muted-foreground uppercase">{vendor.contact_person || 'No Contact Person'}</p>
                    </CardHeader>
                    <CardContent className="p-5 flex-1 space-y-3">
                       <div className="flex items-center gap-3 text-xs font-bold">
                          <FileText size={14} className="text-muted-foreground" />
                          <span className="truncate">{vendor.email || 'No Email'}</span>
                       </div>
                       <div className="flex items-center gap-3 text-xs font-bold">
                          <Tag size={14} className="text-muted-foreground" />
                          <span>{vendor.phone || 'No Phone'}</span>
                       </div>
                       <button className="w-full py-2 mt-2 bg-primary/10 text-primary text-[10px] font-black uppercase rounded-lg hover:bg-primary hover:text-white transition-all">New Purchase</button>
                    </CardContent>
                 </Card>
              ))}
           </div>
        )}

        {/* Add Item Modal */}
        {showAddModal && (
           <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
              <Card className="w-full max-w-md shadow-2xl">
                 <CardHeader className="border-b bg-muted/20 flex flex-row items-center justify-between gap-3">
                    <CardTitle className="min-w-0 text-xl font-black uppercase tracking-tighter">Inventory Registration</CardTitle>
                    <button type="button" onClick={() => setShowAddModal(false)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl hover:bg-secondary" aria-label="Close inventory form"><X size={20} /></button>
                 </CardHeader>
                 <CardContent className="p-6 space-y-4">
                    <div className="space-y-1.5">
                       <label className="text-[10px] font-black uppercase text-muted-foreground">Item Name</label>
                       <input value={itemData.name} onChange={e => setItemData({...itemData, name: e.target.value})} placeholder="e.g. Science Desk" className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                       <div className="space-y-1.5">
                          <label className="text-[10px] font-black uppercase text-muted-foreground">Category</label>
                          <select value={itemData.categoryId} onChange={e => setItemData({...itemData, categoryId: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none">
                             <option value="">-- Choose --</option>
                             {categories.map(c => <option key={c.id} value={c.id}>{c.category_name}</option>)}
                          </select>
                       </div>
                       <div className="space-y-1.5">
                          <label className="text-[10px] font-black uppercase text-muted-foreground">Asset Code</label>
                          <input value={itemData.code} onChange={e => setItemData({...itemData, code: e.target.value})} placeholder="SKU-882" className="w-full px-4 py-2.5 rounded-xl border bg-background text-sm font-bold outline-none" />
                       </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                       <div className="space-y-1.5">
                          <label className="text-[10px] font-black uppercase text-muted-foreground">Min Stock</label>
                          <input type="number" value={itemData.minStock} onChange={e => setItemData({...itemData, minStock: parseInt(e.target.value)})} className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none" />
                       </div>
                       <div className="space-y-1.5">
                          <label className="text-[10px] font-black uppercase text-muted-foreground">Type</label>
                          <select value={itemData.type} onChange={e => setItemData({...itemData, type: e.target.value as any})} className="w-full px-4 py-2.5 rounded-xl border bg-background font-bold outline-none">
                             <option value="Asset">Asset</option>
                             <option value="Consumable">Consumable</option>
                          </select>
                       </div>
                    </div>
                    <button onClick={handleAddItem} className="w-full py-4 bg-primary text-white font-black uppercase rounded-xl shadow-lg mt-2">Publish Asset</button>
                    <button onClick={() => setShowAddModal(false)} className="w-full py-2 text-muted-foreground font-bold text-[10px] uppercase">Cancel</button>
                 </CardContent>
              </Card>
           </div>
        )}
      </div>
    </DashboardLayout>
  )
}
