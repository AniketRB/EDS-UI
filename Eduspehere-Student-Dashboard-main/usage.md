# DataTableTemplate Usage Guide

A comprehensive, feature-rich React data table component with search, filtering, sorting, pagination, and export capabilities.

## Table of Contents
- [Basic Usage](#basic-usage)
- [Props Reference](#props-reference)
- [Features](#features)
  - [Search](#search)
  - [Sorting](#sorting)
  - [Filtering](#filtering)
  - [Pagination](#pagination)
  - [Export](#export)
  - [Actions](#actions)
  - [Summary](#summary)
- [Advanced Examples](#advanced-examples)

## Basic Usage

```jsx
import DataTableTemplate from './DataTableTemplate';

const App = () => {
  const data = [
    { id: 1, name: 'John Doe', email: 'john@example.com', status: 'Active' },
    { id: 2, name: 'Jane Smith', email: 'jane@example.com', status: 'Inactive' },
    { id: 3, name: 'Bob Johnson', email: 'bob@example.com', status: 'Active' }
  ];

  const columns = [
    { key: 'id', header: 'ID' },
    { key: 'name', header: 'Name' },
    { key: 'email', header: 'Email' },
    { key: 'status', header: 'Status' }
  ];

  return (
    <DataTableTemplate
      title="Users"
      data={data}
      columns={columns}
    />
  );
};
```

## Props Reference

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `title` | `string` | - | Table title for export filename |
| `data` | `array` | `[]` | Array of data objects |
| `columns` | `array` | `[]` | Column configuration array |
| `searchable` | `boolean` | `true` | Enable search functionality |
| `filterable` | `boolean` | `true` | Enable filtering functionality |
| `downloadable` | `boolean` | `true` | Enable CSV export |
| `sortable` | `boolean` | `true` | Enable column sorting |
| `pagination` | `boolean` | `true` | Enable pagination |
| `pageSize` | `number` | `10` | Default rows per page |
| `actions` | `array` | `[]` | Row action buttons |
| `summary` | `array` | - | Summary statistics |
| `filters` | `array` | `[]` | Filter configuration |
| `rowsPerPageOptions` | `array` | `[5, 10, 25, 50, 100]` | Available page size options |

## Features

### Search

Enable global search across all columns:

```jsx
<DataTableTemplate
  title="Users"
  data={data}
  columns={columns}
  searchable={true} // Default: true
/>
```

### Sorting

Enable column sorting with custom sort indicators:

```jsx
const columns = [
  { key: 'name', header: 'Name', sortable: true }, // Sortable
  { key: 'email', header: 'Email', sortable: false }, // Not sortable
  { key: 'created', header: 'Created' } // Sortable by default
];

<DataTableTemplate
  data={data}
  columns={columns}
  sortable={true} // Default: true
/>
```

### Filtering

Add custom filters for specific columns:

```jsx
const filters = [
  {
    key: 'status',
    label: 'Status',
    type: 'select',
    options: [
      { value: 'active', label: 'Active' },
      { value: 'inactive', label: 'Inactive' }
    ]
  },
  {
    key: 'department',
    label: 'Department',
    type: 'text' // Default type
  }
];

<DataTableTemplate
  data={data}
  columns={columns}
  filterable={true}
  filters={filters}
/>
```

### Pagination

Customize pagination with rows per page selection:

```jsx
<DataTableTemplate
  data={data}
  columns={columns}
  pagination={true}
  pageSize={10}
  rowsPerPageOptions={[5, 10, 25, 50, 100]}
/>
```

### Export

Enable CSV export functionality:

```jsx
<DataTableTemplate
  title="User Data" // Used for filename: User_Data.csv
  data={data}
  columns={columns}
  downloadable={true} // Default: true
/>
```

### Actions

Add action buttons to each row:

```jsx
import { Edit, Trash2, Eye } from 'lucide-react';

const actions = [
  {
    icon: <Eye className="w-4 h-4" />,
    title: 'View',
    handler: (row) => console.log('View:', row),
    className: 'text-blue-600 hover:text-blue-800 hover:bg-blue-50'
  },
  {
    icon: <Edit className="w-4 h-4" />,
    title: 'Edit',
    handler: (row) => console.log('Edit:', row),
    className: 'text-green-600 hover:text-green-800 hover:bg-green-50'
  },
  {
    icon: <Trash2 className="w-4 h-4" />,
    title: 'Delete',
    handler: (row) => console.log('Delete:', row),
    className: 'text-red-600 hover:text-red-800 hover:bg-red-50'
  }
];

<DataTableTemplate
  data={data}
  columns={columns}
  actions={actions}
/>
```

### Summary

Display summary statistics above the table:

```jsx
const summary = [
  { label: 'Total Users', value: '1,234' },
  { label: 'Active Users', value: '987' },
  { label: 'New This Month', value: '45' }
];

<DataTableTemplate
  data={data}
  columns={columns}
  summary={summary}
/>
```

## Advanced Examples

### Complete Example with All Features

```jsx
import React from 'react';
import { Edit, Trash2, Eye, UserCheck, UserX } from 'lucide-react';
import DataTableTemplate from './DataTableTemplate';

const UserManagement = () => {
  const userData = [
    {
      id: 1,
      name: 'John Doe',
      email: 'john@example.com',
      department: 'Engineering',
      status: 'Active',
      joinDate: '2023-01-15',
      salary: 85000
    },
    {
      id: 2,
      name: 'Jane Smith',
      email: 'jane@example.com',
      department: 'Marketing',
      status: 'Inactive',
      joinDate: '2022-11-20',
      salary: 72000
    },
    {
      id: 3,
      name: 'Bob Johnson',
      email: 'bob@example.com',
      department: 'Sales',
      status: 'Active',
      joinDate: '2023-03-10',
      salary: 68000
    }
  ];

  const columns = [
    { key: 'id', header: 'ID' },
    { key: 'name', header: 'Name' },
    { key: 'email', header: 'Email' },
    { 
      key: 'department', 
      header: 'Department',
      render: (value) => (
        <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs">
          {value}
        </span>
      )
    },
    {
      key: 'status',
      header: 'Status',
      render: (value) => (
        <span className={`px-2 py-1 rounded-full text-xs ${
          value === 'Active' 
            ? 'bg-green-100 text-green-800' 
            : 'bg-red-100 text-red-800'
        }`}>
          {value}
        </span>
      )
    },
    { key: 'joinDate', header: 'Join Date' },
    {
      key: 'salary',
      header: 'Salary',
      render: (value) => `$${value.toLocaleString()}`
    }
  ];

  const filters = [
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      options: [
        { value: 'Active', label: 'Active' },
        { value: 'Inactive', label: 'Inactive' }
      ]
    },
    {
      key: 'department',
      label: 'Department',
      type: 'select',
      options: [
        { value: 'Engineering', label: 'Engineering' },
        { value: 'Marketing', label: 'Marketing' },
        { value: 'Sales', label: 'Sales' }
      ]
    },
    {
      key: 'name',
      label: 'Name',
      type: 'text'
    }
  ];

  const actions = [
    {
      icon: <Eye className="w-4 h-4" />,
      title: 'View Details',
      handler: (row) => alert(`Viewing ${row.name}`),
      className: 'text-blue-600 hover:text-blue-800 hover:bg-blue-50'
    },
    {
      icon: <Edit className="w-4 h-4" />,
      title: 'Edit User',
      handler: (row) => alert(`Editing ${row.name}`),
      className: 'text-green-600 hover:text-green-800 hover:bg-green-50'
    },
    {
      icon: row => row.status === 'Active' ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />,
      title: row => row.status === 'Active' ? 'Deactivate' : 'Activate',
      handler: (row) => alert(`${row.status === 'Active' ? 'Deactivating' : 'Activating'} ${row.name}`),
      className: 'text-orange-600 hover:text-orange-800 hover:bg-orange-50'
    },
    {
      icon: <Trash2 className="w-4 h-4" />,
      title: 'Delete User',
      handler: (row) => {
        if (confirm(`Are you sure you want to delete ${row.name}?`)) {
          alert(`Deleting ${row.name}`);
        }
      },
      className: 'text-red-600 hover:text-red-800 hover:bg-red-50'
    }
  ];

  const summary = [
    { label: 'Total Employees', value: userData.length.toString() },
    { label: 'Active', value: userData.filter(u => u.status === 'Active').length.toString() },
    { label: 'Average Salary', value: `$${Math.round(userData.reduce((sum, u) => sum + u.salary, 0) / userData.length).toLocaleString()}` }
  ];

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold mb-8">User Management</h1>
      
      <DataTableTemplate
        title="Employee Data"
        data={userData}
        columns={columns}
        searchable={true}
        filterable={true}
        downloadable={true}
        sortable={true}
        pagination={true}
        pageSize={10}
        rowsPerPageOptions={[5, 10, 25, 50]}
        actions={actions}
        summary={summary}
        filters={filters}
      />
    </div>
  );
};

export default UserManagement;
```

### Custom Column Rendering

```jsx
const columns = [
  {
    key: 'avatar',
    header: 'Avatar',
    render: (value, row) => (
      <img
        src={value || `https://ui-avatars.com/api/?name=${row.name}`}
        alt={row.name}
        className="w-8 h-8 rounded-full"
      />
    ),
    sortable: false
  },
  {
    key: 'progress',
    header: 'Progress',
    render: (value) => (
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div
          className="bg-teal-600 h-2 rounded-full"
          style={{ width: `${value}%` }}
        />
      </div>
    )
  },
  {
    key: 'tags',
    header: 'Tags',
    render: (value) => (
      <div className="flex flex-wrap gap-1">
        {value.map((tag, index) => (
          <span
            key={index}
            className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs"
          >
            {tag}
          </span>
        ))}
      </div>
    ),
    sortable: false
  }
];
```

### Disable Specific Features

```jsx
<DataTableTemplate
  data={data}
  columns={columns}
  searchable={false}        // Disable search
  filterable={false}        // Disable filters
  downloadable={false}      // Disable CSV export
  sortable={false}          // Disable all sorting
  pagination={false}        // Disable pagination
/>
```

## Styling

The component uses Tailwind CSS classes. You can customize the appearance by:

1. **Overriding classes**: Use CSS specificity to override default styles
2. **Custom action styles**: Use the `className` prop in action objects
3. **Custom column rendering**: Use the `render` function in column objects

## Notes

- The search functionality searches across all visible column values
- Sorting works with strings, numbers, and dates
- Export includes all filtered/searched data, not just the current page
- Action handlers receive the full row data object
- Custom renderers receive both the cell value and the full row object
- Page size changes reset the current page to 1
- Filters are applied before search and sorting