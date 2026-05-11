/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect, ChangeEvent, FormEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Upload, 
  Send, 
  Users, 
  Receipt as ReceiptIcon, 
  Trash2, 
  Loader2, 
  UserPlus, 
  DollarSign,
  Plus,
  ArrowRight
} from 'lucide-react';
import { ReceiptData, ReceiptItem, Assignment, PersonTotal, Message } from './types';
import { parseReceipt, processChatCommand } from './services/geminiService';

export default function App() {
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isProcessingReceipt, setIsProcessingReceipt] = useState(false);
  const [isProcessingChat, setIsProcessingChat] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingReceipt(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = event.target?.result as string;
      setPreviewImage(base64);
      try {
        const data = await parseReceipt(base64, file.type);
        setReceipt(data);
        setMessages([{
          role: 'assistant',
          content: "Receipt uploaded! Who had what? You can say things like 'I had the burger' or 'Share the appetizer between Alice and Bob'.",
          id: Date.now().toString()
        }]);
      } catch (error) {
        console.error("Error parsing receipt:", error);
        setMessages([{
          role: 'assistant',
          content: "Oops, I had trouble reading that receipt. Could you try a clearer photo?",
          id: Date.now().toString()
        }]);
      } finally {
        setIsProcessingReceipt(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSendMessage = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!inputValue.trim() || !receipt || isProcessingChat) return;

    const userMessage: Message = {
      role: 'user',
      content: inputValue,
      id: Date.now().toString()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsProcessingChat(true);

    try {
      const { assignments: nextAssignments, response } = await processChatCommand(
        inputValue,
        receipt.items,
        assignments
      );
      setAssignments(nextAssignments);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: response,
        id: (Date.now() + 1).toString()
      }]);
    } catch (error) {
      console.error("Error processing command:", error);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: "I couldn't quite understand that command. Try saying something like 'Adam had the fries'.",
        id: (Date.now() + 1).toString()
      }]);
    } finally {
      setIsProcessingChat(false);
    }
  };

  const calculateTotals = (): PersonTotal[] => {
    if (!receipt) return [];
    
    // Group people
    const people = Array.from(new Set(assignments.map(a => a.personName)));
    
    return people.map(name => {
      let personSubtotal = 0;
      
      receipt.items.forEach((item, index) => {
        const itemOwners = assignments.filter(a => a.itemIndex === index);
        const isOwner = itemOwners.some(a => a.personName === name);
        if (isOwner) {
          personSubtotal += item.price / itemOwners.length;
        }
      });

      const shareOfTotalSubtotal = receipt.subtotal > 0 ? personSubtotal / receipt.subtotal : 0;
      const personTax = receipt.tax * shareOfTotalSubtotal;
      const personTip = receipt.tip * shareOfTotalSubtotal;

      return {
        name: name as string,
        subtotal: personSubtotal,
        tax: personTax,
        tip: personTip,
        total: personSubtotal + personTax + personTip
      } as PersonTotal;
    });
  };

  const totals = calculateTotals();
  const unassignedItems = receipt?.items.filter((_, i) => !assignments.some(a => a.itemIndex === i)) || [];
  const assignedTotal = totals.reduce((sum, p) => sum + p.total, 0);
  const remainingTotal = (receipt?.total || 0) - assignedTotal;

  return (
    <div className="flex flex-col h-screen bg-slate-100 text-slate-900 font-sans p-6 overflow-hidden">
      {/* Header - Integrated into Bento Style */}
      <header className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center shadow-[4px_4px_0px_0px_rgba(15,23,42,0.2)]">
            <ReceiptIcon className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight leading-none">Splitly</h1>
            <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-600 mt-1">AI Bill Splitter</p>
          </div>
        </div>
        
        {receipt && (
          <button 
            onClick={() => {
              setReceipt(null);
              setAssignments([]);
              setPreviewImage(null);
              setMessages([]);
            }}
            className="px-4 py-2 bg-white border-2 border-slate-900 rounded-xl font-bold text-xs shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none transition-all flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4 text-rose-500" />
            RESET SESSION
          </button>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col lg:flex-row gap-6 overflow-hidden">
        {/* Left Pane - Receipt / Upload */}
        <div className="lg:w-5/12 flex flex-col bg-white rounded-[2rem] border-2 border-slate-900 shadow-[8px_8px_0px_0px_rgba(15,23,42,1)] overflow-hidden">
          <AnimatePresence mode="wait">
            {!receipt ? (
              <motion.div 
                key="uploader"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.05 }}
                className="flex-1 flex flex-col items-center justify-center p-8 bg-indigo-50/30"
              >
                <div className="w-full max-w-sm">
                  <label className="group relative flex flex-col items-center justify-center w-full h-80 border-2 border-dashed border-slate-300 rounded-[2rem] cursor-pointer hover:border-indigo-500 hover:bg-white transition-all bg-white/50 overflow-hidden">
                    <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} disabled={isProcessingReceipt} />
                    
                    <div className="flex flex-col items-center justify-center p-6 text-center">
                      {isProcessingReceipt ? (
                        <>
                          <Loader2 className="w-12 h-12 text-indigo-600 animate-spin mb-4" />
                          <p className="text-sm font-bold uppercase tracking-widest text-slate-500">Parsing Receipt...</p>
                        </>
                      ) : (
                        <>
                          <div className="w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center mb-4 group-hover:rotate-6 transition-transform">
                            <Upload className="w-8 h-8 text-indigo-600" />
                          </div>
                          <p className="text-lg font-black text-slate-900">Upload Receipt</p>
                          <p className="text-xs font-bold text-slate-400 mt-2 uppercase tracking-wide">Drag & drop or click</p>
                        </>
                      )}
                    </div>
                  </label>
                  
                  <div className="mt-8 grid grid-cols-2 gap-4">
                    <div className="p-4 bg-white border border-slate-100 rounded-2xl shadow-sm">
                      <div className="w-8 h-8 bg-indigo-50 rounded-lg flex items-center justify-center mb-2">
                        <Users className="w-4 h-4 text-indigo-600" />
                      </div>
                      <h4 className="font-bold text-[10px] uppercase tracking-widest text-slate-500">Group Split</h4>
                    </div>
                    <div className="p-4 bg-white border border-slate-100 rounded-2xl shadow-sm">
                      <div className="w-8 h-8 bg-emerald-50 rounded-lg flex items-center justify-center mb-2">
                        <DollarSign className="w-4 h-4 text-emerald-600" />
                      </div>
                      <h4 className="font-bold text-[10px] uppercase tracking-widest text-slate-500">Tax/Tip Math</h4>
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div 
                key="receipt-view"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex-1 flex flex-col overflow-hidden"
              >
                <div className="p-6 border-b-2 border-slate-100 flex items-center justify-between bg-indigo-50/50">
                  <div>
                    <h2 className="text-[10px] font-bold uppercase tracking-widest text-indigo-600">Items Scanned</h2>
                    <h3 className="text-lg font-black">{receipt.items.length} Total Items</h3>
                  </div>
                  <span className="px-3 py-1 bg-white border border-slate-200 rounded-full text-[10px] font-mono font-bold">
                    ${receipt.total.toFixed(2)}
                  </span>
                </div>
                
                <div className="flex-1 overflow-y-auto p-6 space-y-3">
                  {receipt.items.map((item, index) => {
                    const itemAssignments = assignments.filter(a => a.itemIndex === index);
                    return (
                      <motion.div 
                        key={index}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className={`p-4 rounded-xl border-2 transition-all ${
                          itemAssignments.length > 0 
                            ? 'bg-white border-slate-100 shadow-sm' 
                            : 'bg-amber-50 border-amber-200'
                        }`}
                      >
                        <div className="flex justify-between items-center mb-2">
                          <h3 className="font-bold text-sm tracking-tight">{item.name}</h3>
                          <span className="font-mono font-black text-sm">
                            ${item.price.toFixed(2)}
                          </span>
                        </div>
                        
                        <div className="flex flex-wrap gap-2">
                          {itemAssignments.length === 0 ? (
                            <span className="text-[9px] font-black text-amber-600 uppercase tracking-widest flex items-center gap-1">
                              Waiting for owner...
                            </span>
                          ) : (
                            <div className="flex -space-x-1">
                              {itemAssignments.map((a, ai) => (
                                <div 
                                  key={ai} 
                                  className="px-2 py-1 bg-slate-900 text-white text-[10px] font-bold rounded-lg border-2 border-white shadow-sm flex items-center gap-1"
                                  title={a.personName}
                                >
                                  {a.personName.charAt(0).toUpperCase()}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>

                <div className="mt-auto p-6 bg-slate-900 text-white flex flex-col gap-2">
                  <div className="flex justify-between text-[10px] uppercase tracking-widest font-bold opacity-60">
                    <span>Subtotal / Tax / Tip</span>
                    <span className="font-mono">${receipt.subtotal.toFixed(0)} / ${receipt.tax.toFixed(0)} / ${receipt.tip.toFixed(0)}</span>
                  </div>
                  <div className="flex justify-between items-end pt-2 border-t border-white/10">
                    <span className="text-xs font-black uppercase opacity-60">Grand Total</span>
                    <span className="text-3xl font-black font-mono tracking-tighter leading-none">
                      ${receipt.total.toFixed(2)}
                    </span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Pane - Chat & Summary */}
        <div className="lg:w-7/12 flex flex-col gap-6 overflow-hidden">
          {/* Chat Card */}
          <div className="h-2/3 bg-white rounded-[2rem] border-2 border-slate-900 shadow-[8px_8px_0px_0px_rgba(15,23,42,1)] flex flex-col relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500"></div>
            
            <div className="p-6 overflow-y-auto flex-1 space-y-6">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-8">
                  <div className="w-20 h-20 bg-indigo-50 rounded-full flex items-center justify-center mb-4">
                    <Send className="w-8 h-8 text-indigo-200" />
                  </div>
                  <h3 className="font-black text-xl text-slate-900 underline decoration-indigo-200 decoration-4 underline-offset-4">Smart Commands</h3>
                  <p className="text-sm font-bold text-slate-400 mt-4 max-w-[280px]">
                    "Dhruv had the nachos" or "Sarah and Sue shared the pizza"
                  </p>
                </div>
              ) : (
                messages.map((m) => (
                  <div 
                    key={m.id}
                    className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`flex gap-3 max-w-[85%] ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-[10px] font-black ${m.role === 'user' ? 'bg-indigo-600' : 'bg-slate-900'}`}>
                        {m.role === 'user' ? 'U' : 'AI'}
                      </div>
                      <div 
                        className={`px-4 py-3 rounded-[1.5rem] text-sm font-medium shadow-sm border-2 ${
                          m.role === 'user' 
                            ? 'bg-indigo-600 text-white border-indigo-700 rounded-tr-none' 
                            : 'bg-slate-50 text-slate-900 border-slate-100 rounded-tl-none'
                        }`}
                      >
                        {m.content}
                      </div>
                    </div>
                  </div>
                ))
              )}
              {isProcessingChat && (
                <div className="flex justify-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-slate-900 flex items-center justify-center text-white text-[10px] font-black">AI</div>
                  <div className="bg-slate-50 px-4 py-3 border-2 border-slate-100 rounded-[1.5rem] rounded-tl-none shadow-sm">
                    <div className="flex gap-1">
                      <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                      <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                      <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <div className="p-4 bg-slate-50 border-t-2 border-slate-900">
              <form onSubmit={handleSendMessage} className="relative flex items-center">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder={receipt ? "Who had what?" : "Waiting for receipt..."}
                  disabled={!receipt || isProcessingChat}
                  className="w-full pl-6 pr-24 py-4 bg-white border-2 border-slate-900 rounded-2xl font-bold shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] focus:outline-none focus:shadow-none focus:translate-x-[2px] focus:translate-y-[2px] transition-all disabled:opacity-50"
                />
                <button 
                  type="submit"
                  disabled={!receipt || !inputValue.trim() || isProcessingChat}
                  className="absolute right-2 px-6 py-2 bg-slate-900 text-white text-xs font-black rounded-xl hover:bg-indigo-600 transition-colors disabled:opacity-50"
                >
                  SEND
                </button>
              </form>
            </div>
          </div>

          {/* Summary Card */}
          <div className="h-1/3 bg-indigo-600 rounded-[2rem] border-2 border-slate-900 shadow-[8px_8px_0px_0px_rgba(15,23,42,1)] p-6 flex flex-col text-white overflow-hidden relative">
            <div className="flex items-center justify-between mb-4 shrink-0">
              <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-200">Live Split Summary</h3>
              {receipt && (
                 <span className="font-mono text-xs font-bold px-2 py-1 bg-white/10 rounded-lg">
                    Spoken: {Math.round((assignedTotal / (receipt?.total || 1)) * 100)}%
                 </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-4 flex-1 overflow-y-auto pr-1 custom-scrollbar">
              {totals.length === 0 ? (
                <div className="col-span-full h-full flex flex-col items-center justify-center opacity-40 border-2 border-dashed border-white/20 rounded-2xl">
                  <UserPlus className="w-8 h-8 mb-2" />
                  <p className="text-[10px] font-black uppercase">Assign some items</p>
                </div>
              ) : (
                <>
                  {totals.map((person, i) => (
                    <motion.div 
                      key={i}
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="bg-white/10 backdrop-blur-sm p-4 rounded-2xl border border-white/10 flex flex-col justify-between"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <div className="w-6 h-6 rounded bg-white text-indigo-600 text-[10px] flex items-center justify-center font-black">
                          {person.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="text-xs font-black truncate">{person.name}</span>
                      </div>
                      <p className="text-2xl font-black font-mono tracking-tighter leading-none">${person.total.toFixed(2)}</p>
                      <p className="text-[8px] font-bold uppercase opacity-60 mt-1">Split Prop.</p>
                    </motion.div>
                  ))}
                  {remainingTotal > 0.05 && (
                    <div className="bg-amber-400/20 rounded-2xl border border-dashed border-amber-400/40 p-4 flex flex-col justify-between">
                       <span className="text-[10px] font-black uppercase text-amber-200">Remaining</span>
                       <p className="text-2xl font-black font-mono tracking-tighter leading-none text-amber-200">${remainingTotal.toFixed(2)}</p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );

}

