import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API } from '../App';
import { Button } from '../components/ui/button';
import { Checkbox } from '../components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { ArrowLeft, Plus, Trash2, Sparkles, Loader2, Share2, X, DollarSign, User, Receipt, FileText, Upload, Folder, FolderOpen, Image as ImageIcon, FileCheck } from 'lucide-react';
import { toast } from 'sonner';

const TripDetails = () => {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activePhase, setActivePhase] = useState('pre');
  const [actionTemplates, setActionTemplates] = useState([]);
  const [showTemplates, setShowTemplates] = useState(false);
  const [visaInfo, setVisaInfo] = useState(null);
  const [loadingVisa, setLoadingVisa] = useState(false);
  const [showVisaDialog, setShowVisaDialog] = useState(false);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [shareEmail, setShareEmail] = useState('');
  const [showExpenseDialog, setShowExpenseDialog] = useState(false);
  const [selectedTodo, setSelectedTodo] = useState(null);
  const [expenseData, setExpenseData] = useState({ 
    amount: '', 
    description: '', 
    category: 'Food & Dining',
    date: new Date().toISOString().split('T')[0]
  });
  const [billFile, setBillFile] = useState(null);
  const [scanningBill, setScanningBill] = useState(false);
  const [showOwnerDialog, setShowOwnerDialog] = useState(false);
  const [ownerInput, setOwnerInput] = useState('');
  const [showDocumentPanel, setShowDocumentPanel] = useState(false);
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [documentFile, setDocumentFile] = useState(null);
  const [documentData, setDocumentData] = useState({
    type: 'Boarding Pass',
    name: ''
  });
  const [uploadingDocument, setUploadingDocument] = useState(false);
  const [expandedFolders, setExpandedFolders] = useState([]);

  useEffect(() => {
    fetchTrip();
    fetchActionTemplates();
  }, [tripId]);

  const fetchTrip = async () => {
    try {
      const response = await axios.get(`${API}/trips/${tripId}`);
      setTrip(response.data);
    } catch (error) {
      toast.error('Failed to load trip');
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const fetchActionTemplates = async () => {
    try {
      const response = await axios.get(`${API}/action-templates`);
      setActionTemplates(response.data);
    } catch (error) {
      toast.error('Failed to load action templates');
    }
  };

  const fetchVisaRequirements = async () => {
    setLoadingVisa(true);
    setShowVisaDialog(true);
    try {
      const response = await axios.post(`${API}/visa-requirements`, {
        country: trip.country
      });
      setVisaInfo(response.data);
    } catch (error) {
      toast.error('Failed to fetch visa requirements');
      setShowVisaDialog(false);
    } finally {
      setLoadingVisa(false);
    }
  };

  const handleToggleTodo = async (todoId, currentStatus) => {
    try {
      const response = await axios.put(`${API}/trips/${tripId}/todos/${todoId}`, {
        completed: !currentStatus
      });
      setTrip(response.data);
    } catch (error) {
      toast.error('Failed to update task');
    }
  };

  const handleUpdateTodoOwner = async (e) => {
    e.preventDefault();
    if (!selectedTodo || !ownerInput) return;
    try {
      const response = await axios.put(`${API}/trips/${tripId}/todos/${selectedTodo.id}`, {
        owner: ownerInput
      });
      setTrip(response.data);
      setOwnerInput('');
      setShowOwnerDialog(false);
      toast.success('Owner assigned');
    } catch (error) {
      toast.error('Failed to update owner');
    }
  };

  const handleDeleteTodo = async (todoId) => {
    try {
      const response = await axios.delete(`${API}/trips/${tripId}/todos/${todoId}`);
      setTrip(response.data);
      toast.success('Task deleted');
    } catch (error) {
      toast.error('Failed to delete task');
    }
  };

  const handleAddTemplate = async (template) => {
    try {
      const newTodo = {
        text: template.text,
        phase: activePhase,
        completed: false
      };
      const response = await axios.post(`${API}/trips/${tripId}/todos`, newTodo);
      setTrip(response.data);
      toast.success('Task added');
    } catch (error) {
      toast.error('Failed to add task');
    }
  };

  const handleShareTrip = async (e) => {
    e.preventDefault();
    if (!shareEmail) return;
    try {
      const response = await axios.post(`${API}/trips/${tripId}/share`, {
        email: shareEmail
      });
      setTrip(response.data);
      setShareEmail('');
      toast.success('Trip shared successfully!');
    } catch (error) {
      toast.error('Failed to share trip');
    }
  };

  const handleRemoveShare = async (email) => {
    try {
      const response = await axios.delete(`${API}/trips/${tripId}/share/${encodeURIComponent(email)}`);
      setTrip(response.data);
      toast.success('Access removed');
    } catch (error) {
      toast.error('Failed to remove access');
    }
  };

  const handleScanBill = async () => {
    if (!billFile) return;
    
    setScanningBill(true);
    try {
      const formData = new FormData();
      formData.append('file', billFile);

      const response = await axios.post(`${API}/trips/${tripId}/scan-bill`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      // Auto-populate form with extracted data
      if (response.data.amount) {
        setExpenseData(prev => ({
          ...prev,
          amount: response.data.amount,
          description: response.data.description || prev.description,
          category: response.data.category || prev.category
        }));
        toast.success('Bill scanned! Review the details below.');
      } else {
        toast.warning('Could not extract expense details. Please enter manually.');
      }
    } catch (error) {
      toast.error('Failed to scan bill');
    } finally {
      setScanningBill(false);
      setBillFile(null);
    }
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    if (!selectedTodo || !expenseData.amount || !expenseData.description) return;
    try {
      const response = await axios.post(
        `${API}/trips/${tripId}/todos/${selectedTodo.id}/expenses`,
        {
          amount: parseFloat(expenseData.amount),
          description: expenseData.description,
          category: expenseData.category,
          date: expenseData.date
        }
      );
      setTrip(response.data);
      setExpenseData({ 
        amount: '', 
        description: '', 
        category: 'Food & Dining',
        date: new Date().toISOString().split('T')[0]
      });
      setBillFile(null);
      setShowExpenseDialog(false);
      toast.success('Expense added to task');
    } catch (error) {
      toast.error('Failed to add expense');
    }
  };

  const handleDeleteExpense = async (todoId, expenseId) => {
    try {
      const response = await axios.delete(
        `${API}/trips/${tripId}/todos/${todoId}/expenses/${expenseId}`
      );
      setTrip(response.data);
      toast.success('Expense deleted');
    } catch (error) {
      toast.error('Failed to delete expense');
    }
  };

  const getAllExpenses = () => {
    if (!trip) return [];
    const allExpenses = [];
    trip.todos.forEach(todo => {
      if (todo.expenses && todo.expenses.length > 0) {
        todo.expenses.forEach(expense => {
          allExpenses.push({
            ...expense,
            taskName: todo.text,
            taskId: todo.id,
            phase: todo.phase
          });
        });
      }
    });
    return allExpenses;
  };

  const getExpensesByCategory = () => {
    const expenses = getAllExpenses();
    const grouped = {};
    expenses.forEach(exp => {
      if (!grouped[exp.category]) {
        grouped[exp.category] = [];
      }
      grouped[exp.category].push(exp);
    });
    return grouped;
  };

  const getTotalTripExpenses = () => {
    return getAllExpenses().reduce((sum, exp) => sum + exp.amount, 0);
  };

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!documentFile) {
      toast.error('Please select a file');
      return;
    }

    setUploadingDocument(true);
    try {
      const formData = new FormData();
      formData.append('file', documentFile);
      formData.append('document_type', documentData.type);
      formData.append('document_name', documentData.name || documentFile.name);

      const response = await axios.post(
        `${API}/trips/${tripId}/documents`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data'
          }
        }
      );

      setTrip(response.data);
      setDocumentFile(null);
      setDocumentData({ type: 'Boarding Pass', name: '' });
      setShowUploadDialog(false);
      toast.success('Document uploaded successfully');
    } catch (error) {
      toast.error('Failed to upload document');
    } finally {
      setUploadingDocument(false);
    }
  };

  const handleDeleteDocument = async (documentId) => {
    try {
      const response = await axios.delete(
        `${API}/trips/${tripId}/documents/${documentId}`
      );
      setTrip(response.data);
      toast.success('Document deleted');
    } catch (error) {
      toast.error('Failed to delete document');
    }
  };

  const getDocumentsByType = () => {
    if (!trip) return {};
    const grouped = {};
    (trip.documents || []).forEach(doc => {
      if (!grouped[doc.type]) {
        grouped[doc.type] = [];
      }
      grouped[doc.type].push(doc);
    });
    return grouped;
  };

  const toggleFolder = (folderName) => {
    setExpandedFolders(prev => 
      prev.includes(folderName) 
        ? prev.filter(f => f !== folderName)
        : [...prev, folderName]
    );
  };

  const getPhaseIcon = (phase) => {
    switch(phase) {
      case 'pre': return FileCheck;
      case 'during': return Receipt;
      case 'after': return FileText;
      case 'expenses': return Receipt;
      case 'documents': return Folder;
      default: return FileText;
    }
  };

  const getPhaseLabel = (phase) => {
    switch (phase) {
      case 'pre': return 'Pre-Travel';
      case 'during': return 'During Travel';
      case 'after': return 'After Travel';
      default: return phase;
    }
  };

  const getTodosByPhase = (phase) => {
    if (!trip) return [];
    return trip.todos.filter(todo => todo.phase === phase);
  };

  const getTemplatesByPhase = (phase) => {
    const existingTexts = getTodosByPhase(phase).map(t => t.text.toLowerCase());
    return actionTemplates
      .filter(template => template.phase === phase)
      .filter(template => !existingTexts.includes(template.text.toLowerCase()));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#FF6B35] animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2 sm:gap-4">
              <Button
                data-testid="back-to-dashboard-btn"
                onClick={() => navigate('/')}
                variant="ghost"
                className="hover:bg-gray-100 text-gray-700 rounded-lg h-9 w-9 p-0"
              >
                <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
              </Button>
              <div>
                <h1 className="text-xl sm:text-3xl font-bold text-[#1A202C]" style={{ fontFamily: 'Outfit, sans-serif' }}>
                  {trip.destination}
                </h1>
                <p className="text-xs sm:text-sm text-[#718096]">
                  {trip.country}
                  {trip.owner && <span className="ml-2 hidden sm:inline">• Owner: {trip.owner}</span>}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <Button
                data-testid="documents-panel-btn"
                onClick={() => setShowDocumentPanel(true)}
                className="bg-[#FF6B35] hover:bg-[#FF6B35]/90 text-white rounded-lg h-9 sm:h-11 px-3 sm:px-6 text-sm"
              >
                <Folder className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Documents ({trip?.documents?.length || 0})</span>
                <span className="sm:hidden ml-1">({trip?.documents?.length || 0})</span>
              </Button>
              <Button
                data-testid="share-trip-btn"
                onClick={() => setShowShareDialog(true)}
                variant="outline"
                className="border-[#FF6B35] text-[#FF6B35] hover:bg-[#FF6B35]/5 rounded-lg h-9 sm:h-11 px-3 sm:px-6 text-sm"
              >
                <Share2 className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Share</span>
              </Button>
              <Button
                data-testid="check-visa-btn"
                onClick={fetchVisaRequirements}
                className="bg-[#E36414] hover:bg-[#E36414]/90 text-white rounded-lg h-9 sm:h-11 px-3 sm:px-6 text-sm whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Check Visa</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8">
        <Tabs value={activePhase} onValueChange={setActivePhase} className="w-full">
          <div className="flex flex-col lg:flex-row gap-4 lg:gap-6">
            {/* Vertical Sidebar Navigation */}
            <div className="w-full lg:w-64 flex-shrink-0">
              <div className="bg-white rounded-xl lg:rounded-2xl border border-gray-100 p-2 lg:sticky lg:top-24" style={{ boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
                <TabsList className="w-full flex flex-row lg:flex-col gap-1 bg-transparent p-0 h-auto overflow-x-auto lg:overflow-x-visible">
                  <TabsTrigger 
                    data-testid="tab-pre"
                    value="pre" 
                    className="w-full lg:w-auto justify-start data-[state=active]:bg-[#FF6B35] data-[state=active]:text-white rounded-lg px-3 lg:px-4 py-2 lg:py-3 text-left hover:bg-gray-50 data-[state=active]:hover:bg-[#FF6B35] whitespace-nowrap"
                  >
                    <FileCheck className="w-4 h-4 lg:w-5 lg:h-5 lg:mr-3" />
                    <div className="flex-1 hidden lg:block">
                      <p className="font-medium text-sm">Pre-Travel</p>
                      <p className="text-xs opacity-70">Before departure</p>
                    </div>
                    <span className="lg:hidden ml-2 text-sm font-medium">Pre</span>
                  </TabsTrigger>
                  <TabsTrigger 
                    data-testid="tab-during"
                    value="during" 
                    className="w-full lg:w-auto justify-start data-[state=active]:bg-[#FF6B35] data-[state=active]:text-white rounded-lg px-3 lg:px-4 py-2 lg:py-3 text-left hover:bg-gray-50 data-[state=active]:hover:bg-[#FF6B35] whitespace-nowrap"
                  >
                    <Sparkles className="w-5 h-5 mr-3" />
                    <div className="flex-1">
                      <p className="font-medium">During Travel</p>
                      <p className="text-xs opacity-70">On the trip</p>
                    </div>
                  </TabsTrigger>
                  <TabsTrigger 
                    data-testid="tab-after"
                    value="after" 
                    className="w-full lg:w-auto justify-start data-[state=active]:bg-[#FF6B35] data-[state=active]:text-white rounded-lg px-3 lg:px-4 py-2 lg:py-3 text-left hover:bg-gray-50 data-[state=active]:hover:bg-[#FF6B35] whitespace-nowrap"
                  >
                    <FileText className="w-5 h-5 mr-3" />
                    <div className="flex-1">
                      <p className="font-medium">After Travel</p>
                      <p className="text-xs opacity-70">Post-trip tasks</p>
                    </div>
                  </TabsTrigger>
                  <div className="h-px bg-gray-200 my-2" />
                  <TabsTrigger 
                    data-testid="tab-expenses"
                    value="expenses" 
                    className="w-full justify-start data-[state=active]:bg-[#E36414] data-[state=active]:text-white rounded-lg px-4 py-3 text-left hover:bg-gray-50 data-[state=active]:hover:bg-[#E36414]"
                  >
                    <Receipt className="w-5 h-5 mr-3" />
                    <div className="flex-1">
                      <p className="font-medium">Expenses</p>
                      <p className="text-xs opacity-70">Track spending</p>
                    </div>
                  </TabsTrigger>
                </TabsList>
              </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 min-w-0">

          <TabsContent value="expenses" className="space-y-6">
            <div className="bg-white rounded-2xl p-6 border border-gray-100" style={{ boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
              <div className="mb-6">
                <h2 className="text-2xl font-semibold text-[#1A202C] mb-2" style={{ fontFamily: 'Outfit, sans-serif' }}>
                  Expense Summary
                </h2>
                <div className="flex items-center gap-8">
                  <div>
                    <p className="text-sm text-[#718096]">Total Spent</p>
                    <p className="font-bold text-3xl text-[#E36414]">₹{getTotalTripExpenses().toLocaleString('en-IN')}</p>
                  </div>
                  {trip?.budget && (
                    <div>
                      <p className="text-sm text-[#718096]">Budget</p>
                      <p className="font-semibold text-2xl text-[#1A202C]">₹{trip.budget.toLocaleString('en-IN')}</p>
                      <p className={`text-sm font-medium mt-1 ${getTotalTripExpenses() > trip.budget ? 'text-red-500' : 'text-green-600'}`}>
                        {getTotalTripExpenses() > trip.budget ? 'Over' : 'Under'} by ₹{Math.abs(trip.budget - getTotalTripExpenses()).toLocaleString('en-IN')}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {getAllExpenses().length > 0 ? (
                <div data-testid="expenses-by-category" className="space-y-6">
                  {Object.entries(getExpensesByCategory()).map(([category, expenses]) => {
                    const categoryTotal = expenses.reduce((sum, exp) => sum + exp.amount, 0);
                    return (
                      <div key={category} className="border border-gray-200 rounded-xl p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="font-semibold text-lg text-[#1A202C]">{category}</h3>
                          <span className="font-bold text-[#E36414]">₹{categoryTotal.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="space-y-2">
                          {expenses.map((expense) => (
                            <div
                              key={expense.id}
                              data-testid={`expense-item-${expense.id}`}
                              className="flex items-start justify-between p-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors"
                            >
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-[#1A202C] mb-1">{expense.description}</p>
                                <div className="flex items-center gap-2 text-xs text-[#718096]">
                                  <span className="truncate">Task: {expense.taskName}</span>
                                  <span>•</span>
                                  <span>{new Date(expense.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                                  <span>•</span>
                                  <span className="px-2 py-0.5 bg-white rounded text-[#718096]">{getPhaseLabel(expense.phase)}</span>
                                </div>
                              </div>
                              <div className="flex items-center gap-3 ml-4 flex-shrink-0">
                                <span className="font-semibold text-[#1A202C]">₹{expense.amount.toLocaleString('en-IN')}</span>
                                <Button
                                  data-testid={`delete-expense-${expense.id}`}
                                  onClick={() => handleDeleteExpense(expense.taskId, expense.id)}
                                  variant="ghost"
                                  size="sm"
                                  className="text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg h-8 w-8 p-0"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div data-testid="empty-expenses" className="text-center py-12">
                  <Receipt className="w-16 h-16 mx-auto text-[#718096] opacity-50 mb-4" />
                  <p className="text-[#718096] mb-2">No expenses recorded yet</p>
                  <p className="text-sm text-[#A0AEC0] mb-4">Add expenses to tasks in Pre-Travel, During, or After tabs</p>
                </div>
              )}
            </div>
          </TabsContent>

          {['pre', 'during', 'after'].map((phase) => (
            <TabsContent key={phase} value={phase} className="space-y-6">
              {/* Todo List */}
              <div className="bg-white rounded-2xl p-6 border border-gray-100" style={{ boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-semibold text-[#1A202C]" style={{ fontFamily: 'Outfit, sans-serif' }}>
                    {getPhaseLabel(phase)} Tasks
                  </h2>
                  <Button
                    data-testid="add-tasks-btn"
                    onClick={() => setShowTemplates(true)}
                    variant="outline"
                    className="border-[#FF6B35] text-[#FF6B35] hover:bg-[#FF6B35]/5 rounded-lg h-10"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Tasks
                  </Button>
                </div>

                {getTodosByPhase(phase).length === 0 ? (
                  <div data-testid="empty-todos" className="text-center py-12">
                    <p className="text-[#718096] mb-4">No tasks added yet</p>
                    <Button
                      onClick={() => setShowTemplates(true)}
                      variant="outline"
                      className="border-[#FF6B35] text-[#FF6B35] hover:bg-[#FF6B35]/5 rounded-lg"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Add Your First Task
                    </Button>
                  </div>
                ) : (
                  <div data-testid="todos-list" className="space-y-3">
                    {getTodosByPhase(phase).map((todo) => {
                      const todoExpenses = todo.expenses || [];
                      const totalExpense = todoExpenses.reduce((sum, exp) => sum + exp.amount, 0);
                      return (
                        <div
                          key={todo.id}
                          data-testid={`todo-item-${todo.id}`}
                          className={`todo-item rounded-xl border border-gray-100 hover:border-gray-200 transition-colors ${todo.completed ? 'completed bg-gray-50' : 'bg-white'}`}
                        >
                          <div className="flex items-start gap-4 p-4">
                            <Checkbox
                              data-testid={`todo-checkbox-${todo.id}`}
                              checked={todo.completed}
                              onCheckedChange={() => handleToggleTodo(todo.id, todo.completed)}
                              className="border-[#FF6B35] data-[state=checked]:bg-[#FF6B35] mt-1"
                            />
                            <div className="flex-1 min-w-0">
                              <p className={`${todo.completed ? 'line-through text-[#A0AEC0]' : 'text-[#1A202C]'} mb-2`}>
                                {todo.text}
                              </p>
                              <div className="flex flex-wrap items-center gap-3 text-xs text-[#718096]">
                                {todo.owner && (
                                  <span className="flex items-center gap-1">
                                    <User className="w-3 h-3" />
                                    {todo.owner}
                                  </span>
                                )}
                                {todo.completion_date && (
                                  <span>
                                    Completed: {new Date(todo.completion_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                  </span>
                                )}
                                {totalExpense > 0 && (
                                  <span className="flex items-center gap-1 font-medium text-[#E36414]">
                                    <Receipt className="w-3 h-3" />
                                    ₹{totalExpense.toLocaleString('en-IN')}
                                  </span>
                                )}
                              </div>
                              {todoExpenses.length > 0 && (
                                <div className="mt-2 pt-2 border-t border-gray-100">
                                  <div className="space-y-1">
                                    {todoExpenses.map((expense) => (
                                      <div key={expense.id} className="flex items-center justify-between text-xs bg-white rounded px-2 py-1.5 border border-gray-100">
                                        <div className="flex items-center gap-2 flex-1 min-w-0">
                                          <span className="text-[#718096] truncate">{expense.description}</span>
                                          <span className="text-[#A0AEC0]">•</span>
                                          <span className="text-[#718096] flex-shrink-0">{expense.category}</span>
                                        </div>
                                        <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                                          <span className="font-medium text-[#1A202C]">₹{expense.amount.toLocaleString('en-IN')}</span>
                                          <Button
                                            onClick={() => handleDeleteExpense(todo.id, expense.id)}
                                            variant="ghost"
                                            size="sm"
                                            className="h-5 w-5 p-0 text-red-400 hover:text-red-600 hover:bg-red-50"
                                          >
                                            <X className="w-3 h-3" />
                                          </Button>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-1">
                              <Button
                                data-testid={`add-expense-${todo.id}`}
                                onClick={() => {
                                  setSelectedTodo(todo);
                                  setShowExpenseDialog(true);
                                }}
                                variant="ghost"
                                size="sm"
                                className="text-[#E36414] hover:text-[#E36414] hover:bg-[#E36414]/5 rounded-lg"
                                title="Add expense"
                              >
                                <Receipt className="w-4 h-4" />
                              </Button>
                              <Button
                                data-testid={`assign-owner-${todo.id}`}
                                onClick={() => {
                                  setSelectedTodo(todo);
                                  setOwnerInput(todo.owner || '');
                                  setShowOwnerDialog(true);
                                }}
                                variant="ghost"
                                size="sm"
                                className="text-[#718096] hover:text-[#FF6B35] hover:bg-[#FF6B35]/5 rounded-lg"
                                title="Assign owner"
                              >
                                <User className="w-4 h-4" />
                              </Button>
                              <Button
                                data-testid={`delete-todo-${todo.id}`}
                                onClick={() => handleDeleteTodo(todo.id)}
                                variant="ghost"
                                size="sm"
                                className="text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </TabsContent>
          ))}
            </div>
          </div>
        </Tabs>
      </main>

      {/* Action Templates Dialog */}
      <Dialog open={showTemplates} onOpenChange={setShowTemplates}>
        <DialogContent className="sm:max-w-[600px] bg-white rounded-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-semibold" style={{ fontFamily: 'Outfit, sans-serif' }}>
              Add Tasks to {getPhaseLabel(activePhase)}
            </DialogTitle>
          </DialogHeader>
          <div data-testid="action-templates-list" className="space-y-2 mt-4">
            {getTemplatesByPhase(activePhase).length === 0 ? (
              <p className="text-center py-8 text-[#718096]">All common tasks have been added!</p>
            ) : (
              getTemplatesByPhase(activePhase).map((template) => (
                <div
                  key={template.id}
                  data-testid={`template-${template.id}`}
                  onClick={() => handleAddTemplate(template)}
                  className="action-template-item bg-white border border-gray-100 rounded-xl p-4 flex items-center justify-between cursor-pointer"
                >
                  <div className="flex-1">
                    <p className="font-medium text-[#1A202C]">{template.text}</p>
                    <p className="text-sm text-[#718096] mt-1">{template.category}</p>
                  </div>
                  <Plus className="w-5 h-5 text-[#FF6B35]" />
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Documents Side Panel */}
      {showDocumentPanel && (
        <>
          <div 
            className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40"
            onClick={() => setShowDocumentPanel(false)}
          />
          <div className="fixed top-0 right-0 h-full w-full sm:w-[500px] bg-white shadow-2xl z-50 flex flex-col animate-in slide-in-from-right duration-300">
            {/* Panel Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div>
                <h2 className="text-2xl font-bold text-[#1A202C]" style={{ fontFamily: 'Outfit, sans-serif' }}>
                  Documents
                </h2>
                <p className="text-sm text-[#718096] mt-1">
                  {trip?.documents?.length || 0} file{trip?.documents?.length !== 1 ? 's' : ''} stored
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  data-testid="upload-document-btn"
                  onClick={() => setShowUploadDialog(true)}
                  className="bg-[#FF6B35] hover:bg-[#FF6B35]/90 text-white rounded-lg h-10 px-4"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Upload
                </Button>
                <Button
                  onClick={() => setShowDocumentPanel(false)}
                  variant="ghost"
                  size="sm"
                  className="hover:bg-gray-100 rounded-lg h-10 w-10 p-0"
                >
                  <X className="w-5 h-5" />
                </Button>
              </div>
            </div>

            {/* Panel Content */}
            <div className="flex-1 overflow-y-auto p-6">
              {trip?.documents && trip.documents.length > 0 ? (
                <div data-testid="documents-by-type" className="space-y-3">
                  {Object.entries(getDocumentsByType()).map(([type, docs]) => {
                    const isExpanded = expandedFolders.includes(type);
                    return (
                      <div key={type} className="border border-gray-200 rounded-xl overflow-hidden">
                        {/* Folder Header */}
                        <button
                          onClick={() => toggleFolder(type)}
                          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            {isExpanded ? (
                              <FolderOpen className="w-6 h-6 text-[#E36414]" />
                            ) : (
                              <Folder className="w-6 h-6 text-[#FF6B35]" />
                            )}
                            <div className="text-left">
                              <h3 className="font-semibold text-[#1A202C]">{type}</h3>
                              <p className="text-xs text-[#718096]">{docs.length} file{docs.length !== 1 ? 's' : ''}</p>
                            </div>
                          </div>
                          <div className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`}>
                            <svg className="w-5 h-5 text-[#718096]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                          </div>
                        </button>

                        {/* Folder Contents */}
                        {isExpanded && (
                          <div className="bg-gray-50 border-t border-gray-200 p-4">
                            <div className="space-y-2">
                              {docs.map((doc) => {
                                const isImage = doc.file_name.match(/\.(jpg|jpeg|png|gif|webp)$/i);
                                return (
                                  <div
                                    key={doc.id}
                                    data-testid={`document-${doc.id}`}
                                    className="bg-white rounded-lg p-3 border border-gray-200 hover:border-[#FF6B35]/30 hover:shadow-sm transition-all"
                                  >
                                    <div className="flex items-center gap-3">
                                      <div className="flex-shrink-0 w-10 h-10 bg-[#FF6B35]/10 rounded flex items-center justify-center">
                                        {isImage ? (
                                          <ImageIcon className="w-5 h-5 text-[#FF6B35]" />
                                        ) : (
                                          <FileText className="w-5 h-5 text-[#FF6B35]" />
                                        )}
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <p className="font-medium text-sm text-[#1A202C] truncate">{doc.name}</p>
                                        <p className="text-xs text-[#718096]">
                                          {new Date(doc.uploaded_at).toLocaleDateString('en-IN', { 
                                            day: 'numeric', 
                                            month: 'short'
                                          })}
                                        </p>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <a
                                          href={`${API.replace('/api', '')}${doc.file_url}`}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="px-3 py-1.5 text-xs font-medium text-[#FF6B35] hover:bg-[#FF6B35]/10 rounded transition-colors"
                                        >
                                          View
                                        </a>
                                        <Button
                                          onClick={() => handleDeleteDocument(doc.id)}
                                          variant="ghost"
                                          size="sm"
                                          className="h-8 w-8 p-0 text-red-400 hover:text-red-600 hover:bg-red-50 rounded"
                                        >
                                          <Trash2 className="w-4 h-4" />
                                        </Button>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div data-testid="empty-documents" className="text-center py-16">
                  <div className="w-20 h-20 mx-auto mb-4 bg-gradient-to-br from-[#FF6B35]/10 to-[#E36414]/10 rounded-2xl flex items-center justify-center">
                    <Folder className="w-10 h-10 text-[#FF6B35]" />
                  </div>
                  <h3 className="text-lg font-semibold text-[#1A202C] mb-2">No documents yet</h3>
                  <p className="text-sm text-[#718096] mb-6 max-w-sm mx-auto">
                    Upload boarding passes, hotel vouchers, tickets, and more
                  </p>
                  <Button
                    onClick={() => setShowUploadDialog(true)}
                    className="bg-[#FF6B35] hover:bg-[#FF6B35]/90 text-white rounded-lg"
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    Upload Document
                  </Button>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Upload Document Dialog */}
      <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
        <DialogContent className="sm:max-w-[500px] bg-white rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-semibold flex items-center gap-2" style={{ fontFamily: 'Outfit, sans-serif' }}>
              <Upload className="w-6 h-6 text-[#FF6B35]" />
              Upload Document
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUploadDocument} className="space-y-4 mt-4">
            <div>
              <Label htmlFor="document-type">Document Type</Label>
              <select
                data-testid="document-type-select"
                id="document-type"
                value={documentData.type}
                onChange={(e) => setDocumentData({ ...documentData, type: e.target.value })}
                className="w-full h-11 bg-white border border-gray-200 rounded-lg px-3 focus:border-[#FF6B35] focus:ring-2 focus:ring-[#FF6B35]/20 outline-none"
              >
                <option value="Boarding Pass">Boarding Pass</option>
                <option value="Hotel Voucher">Hotel Voucher</option>
                <option value="Flight Ticket">Flight Ticket</option>
                <option value="Visa/Passport">Visa/Passport</option>
                <option value="Insurance">Insurance</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <Label htmlFor="document-name">Document Name (Optional)</Label>
              <Input
                data-testid="document-name-input"
                id="document-name"
                value={documentData.name}
                onChange={(e) => setDocumentData({ ...documentData, name: e.target.value })}
                placeholder="e.g., Singapore Airlines Boarding Pass"
                className="h-11 bg-white border-gray-200 focus:border-[#FF6B35] focus:ring-[#FF6B35]/20 rounded-lg"
              />
            </div>
            <div>
              <Label htmlFor="document-file">Select File</Label>
              <input
                data-testid="document-file-input"
                id="document-file"
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => setDocumentFile(e.target.files[0])}
                className="w-full h-11 bg-white border border-gray-200 rounded-lg px-3 py-2 focus:border-[#FF6B35] focus:ring-2 focus:ring-[#FF6B35]/20 outline-none file:mr-4 file:py-1 file:px-4 file:rounded file:border-0 file:text-sm file:font-medium file:bg-[#FF6B35]/10 file:text-[#FF6B35] hover:file:bg-[#FF6B35]/20"
              />
              <p className="text-xs text-[#718096] mt-2">Supported formats: Images (JPG, PNG) and PDF</p>
            </div>
            <Button 
              data-testid="submit-document-btn"
              type="submit" 
              disabled={!documentFile || uploadingDocument}
              className="w-full bg-[#FF6B35] hover:bg-[#FF6B35]/90 text-white h-11 rounded-lg disabled:opacity-50"
            >
              {uploadingDocument ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 mr-2" />
                  Upload Document
                </>
              )}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Assign Owner Dialog */}
      <Dialog open={showOwnerDialog} onOpenChange={setShowOwnerDialog}>
        <DialogContent className="sm:max-w-[450px] bg-white rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-semibold flex items-center gap-2" style={{ fontFamily: 'Outfit, sans-serif' }}>
              <User className="w-6 h-6 text-[#FF6B35]" />
              Assign Owner
            </DialogTitle>
          </DialogHeader>
          {selectedTodo && (
            <div className="mt-4">
              <p className="text-sm text-[#718096] mb-4">Task: {selectedTodo.text}</p>
              <form onSubmit={handleUpdateTodoOwner} className="space-y-4">
                <div>
                  <Label htmlFor="owner-name">Owner Name/Email</Label>
                  <Input
                    data-testid="owner-name-input"
                    id="owner-name"
                    value={ownerInput}
                    onChange={(e) => setOwnerInput(e.target.value)}
                    placeholder="e.g., John or john@email.com"
                    required
                    className="h-11 bg-white border-gray-200 focus:border-[#FF6B35] focus:ring-[#FF6B35]/20 rounded-lg"
                  />
                </div>
                <Button 
                  data-testid="submit-owner-btn"
                  type="submit" 
                  className="w-full bg-[#FF6B35] hover:bg-[#FF6B35]/90 text-white h-11 rounded-lg"
                >
                  Assign Owner
                </Button>
              </form>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add Expense Dialog */}
      <Dialog open={showExpenseDialog} onOpenChange={setShowExpenseDialog}>
        <DialogContent className="sm:max-w-[550px] bg-white rounded-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-semibold flex items-center gap-2" style={{ fontFamily: 'Outfit, sans-serif' }}>
              <Receipt className="w-6 h-6 text-[#E36414]" />
              Add Expense
            </DialogTitle>
          </DialogHeader>
          {selectedTodo && (
            <div className="bg-[#F0F9FF] border border-[#B9E6FE] rounded-lg p-3 mt-4">
              <p className="text-xs text-[#0C4A6E] font-medium mb-1">Adding expense to:</p>
              <p className="text-sm text-[#0C4A6E]">{selectedTodo.text}</p>
            </div>
          )}
          
          {/* Bill Scanner Section */}
          <div className="mt-4 p-4 border-2 border-dashed border-[#FF6B35]/30 rounded-xl bg-[#FF6B35]/5">
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-10 h-10 bg-[#FF6B35]/10 rounded-lg flex items-center justify-center">
                <ImageIcon className="w-5 h-5 text-[#FF6B35]" />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-semibold text-[#1A202C] mb-1">Scan Receipt (Optional)</h4>
                <p className="text-xs text-[#718096] mb-3">Upload a photo of your bill/receipt to auto-fill details</p>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setBillFile(e.target.files[0])}
                    className="text-sm file:mr-2 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-sm file:font-medium file:bg-[#FF6B35] file:text-white hover:file:bg-[#F7931E] file:cursor-pointer"
                  />
                  {billFile && (
                    <Button
                      type="button"
                      onClick={handleScanBill}
                      disabled={scanningBill}
                      className="bg-[#FF6B35] hover:bg-[#F7931E] text-white rounded-lg h-9 px-4 text-sm"
                    >
                      {scanningBill ? (
                        <>
                          <Loader2 className="w-3 h-3 mr-2 animate-spin" />
                          Scanning...
                        </>
                      ) : (
                        'Scan Bill'
                      )}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-gray-200" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-2 text-[#718096]">Or enter manually</span>
            </div>
          </div>

          <form onSubmit={handleAddExpense} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="expense-amount">Amount (₹)</Label>
                <Input
                  data-testid="expense-amount-input"
                  id="expense-amount"
                  type="number"
                  step="0.01"
                  value={expenseData.amount}
                  onChange={(e) => setExpenseData({ ...expenseData, amount: e.target.value })}
                  placeholder="e.g., 5000"
                  required
                  className="h-11 bg-white border-gray-200 focus:border-[#FF6B35] focus:ring-[#FF6B35]/20 rounded-lg"
                />
              </div>
              <div>
                <Label htmlFor="expense-date">Date</Label>
                <Input
                  data-testid="expense-date-input"
                  id="expense-date"
                  type="date"
                  value={expenseData.date}
                  onChange={(e) => setExpenseData({ ...expenseData, date: e.target.value })}
                  required
                  className="h-11 bg-white border-gray-200 focus:border-[#FF6B35] focus:ring-[#FF6B35]/20 rounded-lg"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="expense-category">Category</Label>
              <select
                data-testid="expense-category-select"
                id="expense-category"
                value={expenseData.category}
                onChange={(e) => setExpenseData({ ...expenseData, category: e.target.value })}
                className="w-full h-11 bg-white border border-gray-200 rounded-lg px-3 focus:border-[#FF6B35] focus:ring-2 focus:ring-[#FF6B35]/20 outline-none"
              >
                <option value="Food & Dining">Food & Dining</option>
                <option value="Flights">Flights</option>
                <option value="Accommodation">Accommodation</option>
                <option value="Local Transport">Local Transport</option>
                <option value="Activities & Tours">Activities & Tours</option>
                <option value="Shopping">Shopping</option>
                <option value="Visa & Documents">Visa & Documents</option>
                <option value="Insurance">Insurance</option>
                <option value="Currency Exchange">Currency Exchange</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <Label htmlFor="expense-description">Description</Label>
              <Input
                data-testid="expense-description-input"
                id="expense-description"
                value={expenseData.description}
                onChange={(e) => setExpenseData({ ...expenseData, description: e.target.value })}
                placeholder="e.g., Flight tickets to Singapore"
                required
                className="h-11 bg-white border-gray-200 focus:border-[#FF6B35] focus:ring-[#FF6B35]/20 rounded-lg"
              />
            </div>
            <Button 
              data-testid="submit-expense-btn"
              type="submit" 
              className="w-full bg-[#E36414] hover:bg-[#E36414]/90 text-white h-11 rounded-lg"
            >
              Add Expense
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Share Trip Dialog */}
      <Dialog open={showShareDialog} onOpenChange={setShowShareDialog}>
        <DialogContent className="sm:max-w-[500px] bg-white rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-semibold flex items-center gap-2" style={{ fontFamily: 'Outfit, sans-serif' }}>
              <Share2 className="w-6 h-6 text-[#FF6B35]" />
              Share Trip
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <form onSubmit={handleShareTrip} className="flex gap-2">
              <Input
                data-testid="share-email-input"
                type="email"
                value={shareEmail}
                onChange={(e) => setShareEmail(e.target.value)}
                placeholder="Enter email address"
                className="flex-1 h-11 bg-white border-gray-200 focus:border-[#FF6B35] focus:ring-[#FF6B35]/20 rounded-lg"
              />
              <Button 
                data-testid="add-collaborator-btn"
                type="submit" 
                className="bg-[#FF6B35] hover:bg-[#FF6B35]/90 text-white h-11 px-6 rounded-lg"
              >
                Add
              </Button>
            </form>

            {trip?.shared_with && trip.shared_with.length > 0 && (
              <div className="mt-6">
                <h3 className="text-sm font-medium text-[#718096] mb-3">Shared with</h3>
                <div data-testid="shared-users-list" className="space-y-2">
                  {trip.shared_with.map((email) => (
                    <div
                      key={email}
                      data-testid={`shared-user-${email}`}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                    >
                      <span className="text-sm text-[#1A202C]">{email}</span>
                      <Button
                        data-testid={`remove-share-${email}`}
                        onClick={() => handleRemoveShare(email)}
                        variant="ghost"
                        size="sm"
                        className="text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(!trip?.shared_with || trip.shared_with.length === 0) && (
              <p className="text-sm text-[#718096] text-center py-4">No collaborators yet</p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Visa Requirements Dialog */}
      <Dialog open={showVisaDialog} onOpenChange={setShowVisaDialog}>
        <DialogContent className="sm:max-w-[600px] bg-white rounded-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-semibold flex items-center gap-2" style={{ fontFamily: 'Outfit, sans-serif' }}>
              <Sparkles className="w-6 h-6 text-[#E36414]" />
              Visa Info: {trip?.country}
            </DialogTitle>
          </DialogHeader>
          {loadingVisa ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 text-[#FF6B35] animate-spin" />
            </div>
          ) : visaInfo ? (
            <div data-testid="visa-info-content" className="visa-info-card bg-[#F0F9FF] border border-[#B9E6FE] rounded-xl p-6 mt-4">
              <div className="prose prose-sm max-w-none">
                <div className="text-[#0C4A6E] whitespace-pre-wrap" style={{ lineHeight: '1.8' }}>
                  {visaInfo.requirements}
                </div>
              </div>
              <div className="mt-6 pt-4 border-t border-[#B9E6FE]">
                <p className="text-xs text-[#0C4A6E] opacity-75">
                  ℹ️ AI-generated. Verify with official sources.
                </p>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TripDetails;