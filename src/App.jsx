import React, { useState, useEffect, useMemo } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon, 
  StickyNote, 
  Trash2,
  Plus,
  Edit2,
  Check,
  Sun,
  Moon,
  Save,
  Layers
} from 'lucide-react';

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE','JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate(); 
//returns number of days in a month, handles year transitions, day 0 means last day of previous month

const getFirstDayOfMonth = (year, month) => {
  const day = new Date(year, month, 1).getDay();
  return day === 0 ? 6 : day - 1;
  // used to align dates in grid
  // in js day startes from sunday 0 to saturday 6, but we wat to start from modny so we make it 0 based and shift sunday to end(i.e 6th index)
};

const isSameDay = (d1, d2) => {
  // safety check for null/undefined dates 
  // also used to highlight range of dates when end date is not yet selected, but user is hovering over potential end date
  // new date(y,m,date)==new date(y,m,date) is false because they are different objects in memory
  if (!d1 || !d2) return false;
  return d1.getFullYear() === d2.getFullYear() &&
         d1.getMonth() === d2.getMonth() &&
         d1.getDate() === d2.getDate();
};

const isBetween = (date, start, end) => {
  if (!start || !end) return false; //range should be complete to start the logic if not we dont do anything
  const d = date.getTime();
  const s = start.getTime();
  const e = end.getTime();
  const min = Math.min(s, e);
  const max = Math.max(s, e);
  // Using >= and <= here to include boundaries for task range logic
  return d >= min && d <= max;

  // the function is used to check if a particular date falles within the selected range of dates for both task logic and for hover preview of range selection
};

const formatDateKey = (date) => {
  // this function is used to convert a date into a string which is used as a uniqye key for storing tasks in object, we use year-month-date format to ensure uniqueness and easy retrieval
  // in short date ko id bana diya 
  if (!date) return '';
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};

// MAIN APP COMPONENT

export default function App() {

  // state magment for storing and updating currentdate, selected range(shows blue when hover), notes, task,range tasks, theme
  const [currentDate, setCurrentDate] = useState(new Date(2024, 0, 1));
  const [rangeStart, setRangeStart] = useState(null);
  const [rangeEnd, setRangeEnd] = useState(null);
  const [hoverDate, setHoverDate] = useState(null);
  const [notes, setNotes] = useState({});
  const [tasks, setTasks] = useState({}); // Single-day tasks
  const [rangeTasks, setRangeTasks] = useState([]); // Array of { id, start, end, text }
  const [isFlipping, setIsFlipping] = useState(false);
  const [isYearPickerOpen, setIsYearPickerOpen] = useState(false);
  const [theme, setTheme] = useState('light');
  // Task Editing State
  const [activeTaskDate, setActiveTaskDate] = useState(null);
  const [newTaskText, setNewTaskText] = useState('');
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [editingTaskText, setEditingTaskText] = useState('');

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Load saved data from local storage on initial render
  useEffect(() => {
    // loads saved date from local storage when app is loaded for the first time, and its only runs once because of empty dependency array
    const savedNotes = localStorage.getItem('wall_calendar_notes');
    const savedTasks = localStorage.getItem('wall_calendar_tasks');
    const savedRangeTasks = localStorage.getItem('wall_calendar_range_tasks');
    const savedTheme = localStorage.getItem('wall_calendar_theme');
    
    // after loading the data we need to convert the data into object as the local storage only stores string data
    if (savedNotes) setNotes(JSON.parse(savedNotes));
    if (savedTasks) setTasks(JSON.parse(savedTasks));

    if (savedRangeTasks) {
      // Deserialize dates in range tasks
      const parsed = JSON.parse(savedRangeTasks).map(t => ({
        ...t,
        start: new Date(t.start),
        end: new Date(t.end)
      }));
      setRangeTasks(parsed);
    }
    if (savedTheme) setTheme(savedTheme);
  }, []);

  const handleGlobalSave = () => {
    localStorage.setItem('wall_calendar_notes', JSON.stringify(notes));
    localStorage.setItem('wall_calendar_tasks', JSON.stringify(tasks));
    localStorage.setItem('wall_calendar_range_tasks', JSON.stringify(rangeTasks));
    localStorage.setItem('wall_calendar_theme', theme);
  };

  const handleNoteChange = (text) => {
    const key = `${year}-${month}`;
    setNotes(prev => ({ ...prev, [key]: text }));
  };

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
  };

  const changeMonth = (offset) => {
    setIsFlipping(true);
    setTimeout(() => {
      setCurrentDate(new Date(year, month + offset, 1));
      setIsFlipping(false);
    }, 300);
  };

  const selectYear = (selectedYear) => {
    setCurrentDate(new Date(selectedYear, month, 1));
    setIsYearPickerOpen(false);
  };

  const handleDateClick = (cellDate) => {
    setActiveTaskDate(cellDate); // when a date is clicked we set it as active date, which means on the leftside we will manage the task
    
    if (!rangeStart || (rangeStart && rangeEnd)) { 
    // if no start date is selected or both start and end dates are selected then we start a new range selection by setting the clicked date as the new start date and clearing the end date
      setRangeStart(cellDate);
      setRangeEnd(null);
    } else {
      if (isSameDay(cellDate, rangeStart)) {
        setRangeStart(null); //first click sets the start date and second clicks on same date clears the active date
        return;
      }
      
      if (cellDate < rangeStart) {
        // when user selecte the reverse order of range we swap the start and end date
        setRangeEnd(rangeStart);
        setRangeStart(cellDate);
      } else {
        // user selected the end date in correct order so we just set the end date
        setRangeEnd(cellDate);
      }
    }
  };

  // Task Management
  const addTask = () => {
    if (!newTaskText.trim()) return; //dont accept empty task

    // Determine if this is a range task or single day task
    if (rangeStart && rangeEnd) { 
    //if two dates are selected then its a range task
      const newRangeTask = {
      // add new range task to the list of range tasks
        id: Date.now(),
        start: new Date(rangeStart),
        end: new Date(rangeEnd),
        text: newTaskText,
        type: 'range'
      };
      setRangeTasks(prev => [...prev, newRangeTask]); 

    } else if (activeTaskDate) {
      const key = formatDateKey(activeTaskDate); //convert the date into a string key to store the task in the tasks object
      const newTask = { id: Date.now(), text: newTaskText, type: 'single' };
      setTasks(prev => ({...prev,[key]: [...(prev[key] || []), newTask]}));
    }
    setNewTaskText(''); //clear the input field after adding the task
  };

  const deleteTask = (taskId, type, dateKey = null) => {
    // takes input as id of task that has to be deledted and its type and if its singleday we require date key to find the task in the tasks object and delete it

    //jis id ka task delete karna hai uske alawa sare task ko rakh do
    if (type === 'range') {
      setRangeTasks(prev => prev.filter(t => t.id !== taskId)); 
    } else {
      setTasks(prev => ({
        ...prev,
        [dateKey]: prev[dateKey].filter(t => t.id !== taskId)
      }));
    }
  };

  // used to handle edit task 
  const startEditTask = (task) => {
    setEditingTaskId(task.id);
    setEditingTaskText(task.text);
  };

  const saveEditTask = (type, dateKey = null) => {
    if (type === 'range') {
      setRangeTasks(prev => prev.map(t => t.id === editingTaskId ? { ...t, text: editingTaskText } : t));
    } else {
      setTasks(prev => ({
        ...prev,
        [dateKey]: prev[dateKey].map(t => t.id === editingTaskId ? { ...t, text: editingTaskText } : t)
      }));
    }
    setEditingTaskId(null);
  };

  const calendarGrid = useMemo(() => {
    // useMemo is used to optimize the performace of the loop by memorizing the result and only recalculating when year or month changes
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month); //month kis weekday se start ho raha hai
    const prevMonthDays = getDaysInMonth(year, month - 1);
    const cells = [];

    for (let i = firstDay - 1; i >= 0; i--) {
      // suppose lets take an example current month starts on thursday then first 3 days should be from prevmonth
      // so depending on prevmonth days we count the wanted dated in revorder to show in thr gris & current false because they are from prev month so its is faded out
      cells.push({ day: prevMonthDays - i, current: false, date: new Date(year, month - 1, prevMonthDays - i) });
    }

    for (let i = 1; i <= daysInMonth; i++) {
      // fills the grid of current month with current true because they are from current month so they are fully visible
      cells.push({ day: i, current: true, date: new Date(year, month, i) });
    }

    const remaining = 42 - cells.length;
    for (let i = 1; i <= remaining; i++) {
      // after filling the prevmonth and current month days if we are left with remaing grid we fill them with next month days with faded color
      cells.push({ day: i, current: false, date: new Date(year, month + 1, i) });
    }

    return cells;
  }, [year, month]);

  const currentMonthNote = notes[`${year}-${month}`] || "";
  
  // Calculate tasks for the active day
  const activeDateKey = activeTaskDate ? formatDateKey(activeTaskDate) : null; //agar koi active day hai tho uska key bano warna null rakho
  const activeDayTasks = useMemo(() => {
    if (!activeTaskDate) return [];
    
    const singleTasks = tasks[activeDateKey] || []; //gets the single day tassk if there else empty array
    const intersectingRangeTasks = rangeTasks.filter(rt => 
      isBetween(activeTaskDate, rt.start, rt.end) //filter the range tasks to find the task which are in the range of active date, because if active date is in the range of start and end date of a range task then we consider that task as active for that day and show it in the task list on left side
    );
    return [...singleTasks, ...intersectingRangeTasks];
  }, [activeTaskDate, tasks, rangeTasks, activeDateKey]);

  // Theme styles
  const isDark = theme === 'dark';
  const themeClasses = {
    bg: isDark ? 'bg-slate-950' : 'bg-slate-100',
    card: isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200',
    text: isDark ? 'text-slate-100' : 'text-slate-800',
    textMuted: isDark ? 'text-slate-400' : 'text-slate-400',
    gridHover: isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100',
    subtleBg: isDark ? 'bg-slate-800' : 'bg-slate-50',
    border: isDark ? 'border-slate-700' : 'border-slate-100'
  };

  return (
    <div className={`min-h-screen ${themeClasses.bg} p-4 md:p-8 flex flex-col items-center font-sans ${themeClasses.text} transition-colors duration-300`}>
      
      {/* Top Bar / Theme Switcher */}
      <div className="max-w-4xl w-full flex justify-end mb-4 gap-2">
        <button 
          onClick={handleGlobalSave} //save chnage at local storage like task, range task, notes and theme by calling handleGlobalSave func
          className="flex items-center gap-2 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg text-sm font-bold shadow-lg transition-all"
        >
          <Save size={18} /> SAVE CHANGES
        </button>
        <button 
          onClick={toggleTheme} //toggle the theme b/w light and dark by calling toggleTheme func
          className={`p-2 rounded-lg ${themeClasses.card} shadow-md flex items-center gap-2 px-4 text-sm font-medium`}
        >
          {isDark ? <Sun size={18} className="text-yellow-400" /> : <Moon size={18} className="text-blue-500" />}
          {isDark ? 'LIGHT MODE' : 'DARK MODE'}
        </button>
      </div>

      {/* main calender grid */}
      <div className={`max-w-4xl w-full ${themeClasses.card} shadow-2xl rounded-b-xl overflow-hidden flex flex-col border-t-[20px] ${isDark ? 'border-slate-800' : 'border-slate-200'} relative`}>
        
        {/* Spiral Binding */}
        <div className="absolute top-[-20px] left-0 w-full h-8 flex justify-around px-8 pointer-events-none">
          {Array.from({ length: 24 }).map((_, i) => (
            <div key={i} className={`w-1.5 h-8 bg-gradient-to-b ${isDark ? 'from-slate-700 to-slate-900' : 'from-slate-400 to-slate-200'} rounded-full border ${isDark ? 'border-slate-800' : 'border-slate-300'} transform -translate-y-1`}></div>
          ))}
        </div>

        {/* Hero Section: shows top image */}
        <div className={`relative h-64 md:h-80 overflow-hidden transition-all duration-500 ${isFlipping ? 'opacity-50 scale-95' : 'opacity-100 scale-100'}`}>
          <img 
            src={`https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&q=80&w=1200`}
            alt="Hero"
            className="w-full h-full object-cover grayscale-[0.2]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div> //dark overlay to make the text visible on image
          
          <div className="absolute bottom-0 left-0 w-full">
             <svg viewBox="0 0 1000 200" className="w-full h-auto drop-shadow-lg" preserveAspectRatio="none">
               <path d="M0,100 L400,180 L600,120 L1000,180 L1000,200 L0,200 Z" fill="#0ea5e9" opacity="0.9" />
               <path d="M0,150 L300,190 L700,140 L1000,195 L1000,200 L0,200 Z" fill="#0284c7" />
             </svg>
             
             <div className="absolute bottom-6 right-8 text-right text-white select-none">
               <div className="relative inline-block">
                 <h2 
                  // onClick={() => setIsYearPickerOpen(!isYearPickerOpen)} //openyear box
                  className="text-xl md:text-2xl font-light tracking-widest cursor-pointer hover:text-blue-200 transition-colors flex items-center justify-end gap-2"
                 >
                   {year} <ChevronRight size={16} className={isYearPickerOpen ? 'rotate-90' : ''} />
                 </h2>
                 {isYearPickerOpen && (
                   <div className={`absolute bottom-full right-0 mb-2 p-4 ${themeClasses.card} rounded-xl shadow-2xl grid grid-cols-3 gap-2 z-50 text-slate-800`}>
                     {[2024, 2025,2026,2027].map(y => (
                       <button 
                        key={y} 
                        onClick={() => selectYear(y)}
                        className={`p-2 rounded hover:bg-blue-500 hover:text-white transition-colors ${year === y ? 'bg-blue-600 text-white' : 'bg-slate-100'}`}
                       >
                         {y}
                       </button>
                     ))}
                   </div>
                 )}
               </div>
               <h1 className="text-4xl md:text-6xl font-bold tracking-tighter leading-none">{MONTHS[month]}</h1>
             </div>

             <div className="absolute top-4 right-4 flex gap-2">
                <button onClick={() => changeMonth(-1)} className="p-2 bg-white/20 hover:bg-white/40 backdrop-blur-md rounded-full text-white"><ChevronLeft size={24} /></button> 
                {/* //previous month button */}
                {/* //next month button */}
                <button onClick={() => changeMonth(1)} className="p-2 bg-white/20 hover:bg-white/40 backdrop-blur-md rounded-full text-white"><ChevronRight size={24} /></button> 
             </div>
          </div>
        </div>

        <div className="flex flex-col md:flex-row p-6 md:p-8 gap-8">
          
          {/* Sidebar: Notes & Tasks */}
          <div className="w-full md:w-1/3 flex flex-col gap-6">
            
            {/* Notes Section */}
            <div>
              <div className={`flex items-center gap-2 border-b ${themeClasses.border} pb-2 mb-4`}>
                <StickyNote size={18} className="text-blue-500" />
                <h3 className="font-bold text-xs tracking-widest uppercase opacity-60">Monthly Notes</h3>
              </div>
              <textarea 
                value={currentMonthNote}  //shows note of current moenth and year by using the key to find the note in the notes object
                onChange={(e) => handleNoteChange(e.target.value)}
                placeholder="Monthly goals..."
                className={`w-full h-32 resize-none ${themeClasses.subtleBg} rounded-lg p-4 text-sm focus:outline-none ring-1 ring-transparent focus:ring-blue-500/20 transition-all`}
              />
            </div>

            {/* Tasks Section */}
            <div className="flex-grow">
              <div className={`flex items-center justify-between border-b ${themeClasses.border} pb-2 mb-4`}>
                <div className="flex items-center gap-2">
                  <Check size={18} className="text-green-500" />
                  <h3 className="font-bold text-xs tracking-widest uppercase opacity-60">Daily Tasks</h3>
                </div>
                {activeTaskDate && <span className="text-[10px] font-bold text-blue-500">{activeTaskDate.toLocaleDateString()}</span>} 
                {/* if activedate is selected then show that  */}
              </div>

              {!activeTaskDate ? (
                <div className={`p-6 rounded-xl border border-dashed ${themeClasses.border} text-center`}>
                  <p className="text-xs opacity-50 italic">Click a date to manage tasks</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <input 
                      type="text" //input field for adding new task
                      value={newTaskText} //bind the value of input field to newTaskText state
                      onChange={(e) => setNewTaskText(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && addTask()}
                      placeholder={rangeStart && rangeEnd ? "Add range task..." : "Add task..."}
                      className={`flex-grow text-xs p-2 rounded-lg ${themeClasses.subtleBg} border ${themeClasses.border} focus:outline-none`}
                    />
                    {/* button is + icon used to add new task */}
                    <button onClick={addTask} className="p-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"><Plus size={16}/></button>
                  </div>

                  {rangeStart && rangeEnd && (
                    <div className="text-[10px] text-blue-500 font-bold bg-blue-500/10 p-2 rounded-md flex items-center gap-2">
                      <Layers size={12} /> RANGE TASK MODE ACTIVE
                    </div>
                  )}
                  
                  <div className="max-h-60 overflow-y-auto space-y-2 pr-2">
                    {activeDayTasks.map(task => ( //loop through the active day tasks and show them in the list, if the task is in edit mode then show the input field with save button otherwise show the task text with edit and delete button
                      <div key={task.id} className={`group flex flex-col p-2 rounded-lg ${themeClasses.subtleBg} border ${themeClasses.border} ${task.type === 'range' ? 'border-l-4 border-l-blue-500' : ''}`}>
                        <div className="flex items-center justify-between">
                          {editingTaskId === task.id ? (
                            <div className="flex gap-1 w-full">
                              <input 
                                autoFocus
                                value={editingTaskText}
                                onChange={(e) => setEditingTaskText(e.target.value)}
                                className="bg-transparent text-xs outline-none flex-grow"
                              />
                              <button onClick={() => saveEditTask(task.type, task.type === 'single' ? activeDateKey : null)}><Check size={14} className="text-green-500"/></button>
                            </div>
                          ) : (
                            <>
                              <div className="flex flex-col gap-1 overflow-hidden">
                                <span className="text-xs truncate max-w-[150px] font-medium">{task.text}</span>
                                {task.type === 'range' && (
                                  <div className="flex items-center gap-1">
                                    <span className="text-[9px] bg-blue-500 text-white px-1.5 py-0.5 rounded uppercase font-bold tracking-tighter">Range</span>
                                    <span className="text-[9px] text-slate-400 font-mono italic">
                                      {task.start.getDate()} - {task.end.getDate()} {MONTHS[task.start.getMonth()].substring(0,3)}
                                    </span>
                                  </div>
                                )}
                              </div>
                              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button onClick={() => startEditTask(task)} className="p-1 hover:text-blue-500"><Edit2 size={12}/></button>
                                <button onClick={() => deleteTask(task.id, task.type, task.type === 'single' ? activeDateKey : null)} className="p-1 hover:text-red-500"><Trash2 size={12}/></button>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                    {activeDayTasks.length === 0 && (
                      <p className="text-center py-4 text-[10px] opacity-40 uppercase tracking-widest font-bold">No tasks for today</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Calendar Grid */}
          <div className="flex-grow flex flex-col">
            <div className="grid grid-cols-7 mb-4">
              {DAYS.map((day, i) => ( //fixed lables for days of week with blue color for weekends and muted color for weekdays
                <div key={day} className={`text-center text-[10px] font-bold tracking-widest p-2 ${i >= 5 ? 'text-blue-500' : themeClasses.textMuted}`}>
                  {day}
                </div>
              ))}
            </div>

            <div className={`grid grid-cols-7 gap-y-1 transition-opacity duration-300 ${isFlipping ? 'opacity-0' : 'opacity-100'}`}>
              {calendarGrid.map((cell, idx) => { //looping for 42cells each cell has date,day, and current info
                const dateKey = formatDateKey(cell.date); //for each cell create a key to find and assgin task for it 
                
                // Indicators logic
                const hasSingleTasks = tasks[dateKey]?.length > 0; //bool value tells if we have task for that cell ot not
                const hasRangeTasks = rangeTasks.some(rt => isBetween(cell.date, rt.start, rt.end)); //does any rnage cover task for the cell
                
                const isStart = isSameDay(cell.date, rangeStart); // firstclick sets start date, second click on same date reset it
                const isEnd = isSameDay(cell.date, rangeEnd); 
                
                // Range highlight including hover preview
                let isInRange = isBetween(cell.date, rangeStart, rangeEnd); //if cel falls b/w start and end date then its is in rnage so we show it with blue bg
                if (!rangeEnd && rangeStart && hoverDate) {
                  isInRange = isBetween(cell.date, rangeStart, hoverDate); //if endate is not selected but startdate is selected &when user hover over cell we show range by chnaging th bg
                }

                const isToday = isSameDay(cell.date, new Date()); //highlight current date with different style
                const isActive = isSameDay(cell.date, activeTaskDate); //highlight the active date which is selected for task management on left side with different style

                return (
                  <button
                    key={idx}
                    onClick={() => cell.current && handleDateClick(cell.date)}
                    onMouseEnter={() => cell.current && setHoverDate(cell.date)}
                    onMouseLeave={() => setHoverDate(null)}
                    disabled={!cell.current}
                    className={`
                      relative group py-3 md:py-4 transition-all
                      ${!cell.current ? 'opacity-20 cursor-default' : 'cursor-pointer'}
                      ${isInRange ? (isDark ? 'bg-blue-500/10' : 'bg-blue-50') : ''}
                      ${isStart ? (isDark ? 'bg-blue-500/20' : 'bg-blue-50') + ' rounded-l-full' : ''}
                      // if its start date then we show it with blue bg and rounded left side to make it look like a pill
                      ${isEnd ? (isDark ? 'bg-blue-500/20' : 'bg-blue-50') + ' rounded-r-full' : ''}
                      // if its end date then we show it with blue bg and rounded right side to make it look like a pill
                    `}
                  >
                    <div className={`
                      relative z-10 text-sm font-medium mx-auto w-8 h-8 md:w-10 md:h-10 flex flex-col items-center justify-center rounded-full transition-all
                      ${isStart || isEnd ? 'bg-blue-500 text-white shadow-lg' : ''}
                      ${isActive && !isStart && !isEnd ? 'ring-2 ring-blue-400' : ''}
                      // if its active date then we show it with blue ring but if its also start or end date then we show it with blue bg and white text so we dont show the ring in that case to avoid conflict of styles
                      ${!isStart && !isEnd && isToday ? 'ring-2 ring-red-500 font-bold text-red-500' : ''}
                      ${cell.current && !isStart && !isEnd ? themeClasses.gridHover : ''}
                    `}>
                      <span>{cell.day}</span> {/* shows the date number in the cell */}
                      
                      {/* Indicators shows differnt color for single and rnage task */}
                      <div className="absolute bottom-1 flex gap-0.5">
                        {hasRangeTasks && !isStart && !isEnd && (
                          <div className="w-1 h-1 bg-blue-500 rounded-full"></div>
                        )}
                        {hasSingleTasks && !isStart && !isEnd && (
                          <div className="w-1 h-1 bg-green-500 rounded-full"></div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selection Status */}
            <div className={`mt-auto pt-6 flex justify-between items-center text-[10px] font-bold tracking-widest ${themeClasses.textMuted}`}>
              <div className="flex gap-4">
                <div className="flex items-center gap-2"><div className="w-2 h-2 bg-blue-500 rounded-full"></div> RANGE TASK</div>
                <div className="flex items-center gap-2"><div className="w-2 h-2 bg-green-500 rounded-full"></div> SINGLE TASK</div>
              </div>
              {rangeStart && (
                <button onClick={() => {setRangeStart(null); setRangeEnd(null);}} className="text-blue-500 hover:underline">
                  CLEAR SELECTION
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes fade-in { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
        .group:hover .group-hover\\:opacity-100 { animation: fade-in 0.2s ease-out; }
      `}} />
    </div>
  );
}
