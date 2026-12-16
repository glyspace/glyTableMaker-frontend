import { useEffect, useMemo, useState } from "react";
import { deleteJson, getAuthorizationHeader, getBlob, getCartoonById, getCartoonSetting, getJson, loadCartoons, postJson } from "../utils/api";
import { axiosError } from "../utils/axiosError";
import { MRT_ShowHideColumnsButton, MRT_ToggleDensePaddingButton, MRT_ToggleFiltersButton, MRT_ToggleFullScreenButton, MRT_ToggleGlobalFilterButton, MaterialReactTable, useMaterialReactTable } from "material-react-table";
import { Box, IconButton, Switch, Tooltip } from "@mui/material";
import { ConfirmationModal } from "./ConfirmationModal";
import DeleteIcon from '@mui/icons-material/Delete';
import NoteAddIcon from '@mui/icons-material/NoteAdd';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import InfoIcon from '@mui/icons-material/Info';
import PropTypes from "prop-types";
import EditIcon from '@mui/icons-material/Edit';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
//import ExitToAppIcon from '@mui/icons-material/ExitToApp';
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import PrintIcon from '@mui/icons-material/Print';
import SaveIcon from '@mui/icons-material/Save';
import { useNavigate } from "react-router-dom";
import { Button, Col, Form, Row } from "react-bootstrap";
import TagEdit from "./TagEdit";
import { FormLabel } from "./FormControls";
import RestorePageIcon from '@mui/icons-material/RestorePage';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import IosShareIcon from '@mui/icons-material/IosShare';

// server side table
const Table = (props) => {
    //data and fetching state
    const [data, setData] = useState([]);
    const [isError, setIsError] = useState(false);
    const [isDeleteError, setIsDeleteError] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [isRefetching, setIsRefetching] = useState(false);
    const [rowCount, setRowCount] = useState(0);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [showRetractModal, setShowRetractModal] = useState(false);
    const [showDeleteAllModal, setShowDeleteAllModal] = useState(false);
    const [enableTagDialog, setEnableTagDialog] = useState(false);
    const [selectedId, setSelectedId] = useState(-1);
    const [tags, setTags] = useState("");
    const [validate, setValidate] = useState(false);
    //table state
    const [columnFilters, setColumnFilters] = useState(props.columnFilters ?? []);
    const [globalFilter, setGlobalFilter] = useState('');
    const [sorting, setSorting] = useState(() => {
      if (Array.isArray(props.initialSortColumn)) {
        return props.initialSortColumn;
      }
      if (props.initialSortColumn) {
        return [{ id: props.initialSortColumn, desc: false }];
      }
      return [];
    });
    const [pagination, setPagination] = useState({
        pageIndex: 0,
        pageSize: 10,
    });
    const [columnVisibility, setColumnVisibility] = useState(props.columnVisibility ?? {});
    const [rowSelection, setRowSelection] = useState(props.selected ?? {});
    const [selectedData, setSelectedData] = useState(props.selectedRows ?? []);
    const [reason, setReason] = useState("");

    let navigate = useNavigate();

    const handleCopy = (row) => {
      if (props.onCopy) props.onCopy(row.original);
      else navigate(props.copy + row.original[props.rowId]);
    };

    async function loadDatasetCartoons(rows) {
      const updated = [];
    
      for (const row of rows) {
        if (row.glytoucanId) {
            await getCartoonById(row.glytoucanId).then ((json) => {
                updated.push({
                ...row,
                cartoon: json.data.data, 
                });
            }).catch(function(error) {
                  console.log ("could not get the cartoon " + error);
                  updated.push({...row });
            });
        }
      }
    
      return updated;
    }

    const fetchData = async () => {
        if (!data.length) {
          setIsLoading(true);
        } else {
          setIsRefetching(true);
        }

        getCartoonSetting();

        props.authCheckAgent && props.authCheckAgent();
    
        let searchParams = "start=" + pagination.pageIndex;
        searchParams += "&size=" + pagination.pageSize;
        searchParams += "&filters=" + encodeURIComponent(JSON.stringify(columnFilters ?? []));
        searchParams += "&globalFilter=" + encodeURIComponent(globalFilter ?? "");
        searchParams += '&sorting=' + encodeURIComponent(JSON.stringify(sorting ?? []));

        let url = props.ws;
        if (url.includes("?")) {
          url = url + "&" + searchParams;
        } else {
          url = url + "?" + searchParams;
        }
    
        getJson (url, getAuthorizationHeader()).then ( (json) => {
          setData(json.data.data.objects);
          setRowCount(json.data.data.totalItems);
          if (url.includes ("glycans")) {
            loadCartoons(json.data.data.objects).then((updated) => {
              setData(updated);
            });
          } else if (url.includes ("getdatasetdata")) {   // dataset detail page
            loadDatasetCartoons(json.data.data.objects).then((updated) => {
              setData(updated);
            });
          }
          setIsError(false);
          setIsLoading(false);
          setIsRefetching(false);
        }).catch (function(error) {
          if (error && error.response && error.response.data) {
              setIsError(true);
              setErrorMessage(error.response.data.message);
              setIsLoading(false);
              setIsRefetching(false);
              return;
          } else {
              setIsRefetching(false);
              setIsLoading(false);
              axiosError(error, null, props.setAlertDialogInput);
              return;
          }
        });
        props.refresh && props.refresh();
      };

      useEffect(()=> {
        // load settings
        props.authCheckAgent && props.authCheckAgent();
        if (props.columnsettingsws) {
          getJson(props.columnsettingsws, getAuthorizationHeader()).then (({ data }) => {
            let visibilityList = {};
            if (data.data && data.data.length > 0) {
              data.data.map ((setting, index) => {
                visibilityList[setting.columnName] = setting.visible;
              });
              setColumnVisibility(visibilityList);
            } else {
              // default setting
              if (!props.columnVisibility)
                setColumnVisibility({ "information": false, "collectionNo": false, "byonicString": false, "condensedString": false});
            }
          }).catch(function(error) {
            if (!props.columnVisibility)
              setColumnVisibility({ "information": false, "collectionNo": false, "byonicString": false, "condensedString": false});
            axiosError(error, null, props.setAlertDialogInput);
          });
        } else {
          // default setting
          if (!props.columnVisibility)
            setColumnVisibility({ "information": false, "collectionNo": false, "byonicString": false, "condensedString": false});
        }
      }, []);
    
      useEffect(() => {
        if (props.ws) {
            fetchData();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [
        columnFilters,
        globalFilter,
        pagination.pageIndex,
        pagination.pageSize,
        sorting,
        columnVisibility,
        props.ws,
        props.data,
      ]);

      const openDeleteConfirmModal = (row) => {
        setSelectedId(row.original[props.rowId]);
        if (props.deletews && props.deletews.includes("retract"))
          setShowRetractModal(true);
        else setShowDeleteModal(true);
      };

      const openAddTagModal = (row) => {
        setSelectedId(row.original[props.rowId]);
        setTags(row.original.tags.map(tag => tag.label));
        setEnableTagDialog(true);
      };

      const updateTags = (tags) => {
        setTags(tags);
        var row = data.find(item => 
          item[props.rowId] === selectedId);
        if (row) {
          let tagJson = [];
          tags.map ((tag) => {
            var json = {
              "label": tag
            };
            tagJson.push(json);
          })
          row["tags"] = tagJson;
        }
      }

      const confirmDelete = () => {
        if (selectedId !== -1) {
          deleteRow(selectedId);
        }
      }

      const editRow = (row) => {
        props.editInPlace && props.editInPlace(row);
      }

      const recover = (id) => {
        if (props.recoverws) {
          setIsLoading(true);
          setIsError(false);
          props.authCheckAgent();
      
          var url = props.recoverws + id;
          postJson (url, null, getAuthorizationHeader()).then (({ data }) => {
            setIsLoading(false);
            setIsError(false);
            fetchData();
          }).catch (function(error) {
              if (error && error.response && error.response.data) {
                  setIsError(true);
                  setErrorMessage(error.response.data.message);
                  setIsLoading(false);
              } else {
                  setIsLoading(false);
                  axiosError(error, null, props.setAlertDialogInput);
              }
          });
        }
        else {
            props.recover && props.recover(id);
        }
      }
    
      const deleteRow = (id) => {
        if (props.deletews) {
            setIsLoading(true);
            setIsError(false);
            props.authCheckAgent();
        
            var url = props.deletews + id;
            if (reason && reason.length > 0) {
              url += "?reason=" + encodeURIComponent(reason);
            }
            deleteJson (url, getAuthorizationHeader()).then ( (data) => {
                setIsLoading(false);
                setIsError(false);
                setIsDeleteError(false);
                setShowDeleteModal(false);
                setShowRetractModal(false);
                if (props.ws) fetchData();
            }).catch (function(error) {
                if (error && error.response && error.response.data) {
                    setIsError(true);
                    setIsDeleteError(true);
                    setErrorMessage(error.response.data.message);
                    setIsLoading(false);
                } else {
                    setIsLoading(false);
                    axiosError(error, null, props.setAlertDialogInput);
                }
                setShowDeleteModal(false);
                setShowRetractModal(false);
            }
            );
        } else {
            // only remove from the data
            props.delete && props.delete(id);
            setShowDeleteModal(false);

        }
      }

      const deleteSelectedRows = () => {
        if (props.deleteAllws) {
          setIsLoading(true);
          setIsError(false);
          props.authCheckAgent();
          let toDelete = [];
          for (const rowId in rowSelection) {
            if (rowSelection[rowId]) { // selected
              toDelete.push (Number(rowId));
            }
          }
          postJson (props.deleteAllws, toDelete, getAuthorizationHeader()).then ( (data) => {
              setIsLoading(false);
              setIsError(false);
              setIsDeleteError(false);
              fetchData();
              setShowDeleteAllModal(false);
          }).catch (function(error) {
              if (error && error.response && error.response.data) {
                  if (props.setTextAlertInput) {
                    props.setTextAlertInput ({"show" : true, "message" : error.response.data.message});
                  }
                  else {
                    setIsDeleteError(true);
                    setErrorMessage(error.response.data.message);
                    setIsError(true);
                  }
                  setIsLoading(false);
              } else {
                  setIsLoading(false);
                  axiosError(error, null, props.setAlertDialogInput);
              }
              fetchData();
              setShowDeleteAllModal(false);
          }
          );
        } else {
          for (const rowId in rowSelection) {
            if (rowSelection[rowId]) { // selected
              props.delete && props.delete(rowId);
            }
          }
          setShowDeleteAllModal(false);
        }
      }

      const handleAddTag = () => {
        if (props.addtagws) {
          props.authCheckAgent();
          /*setValidate(false);
          if (tags.length < 1) {
            setValidate(true);
            return;
          }*/
          postJson (props.addtagws + selectedId, tags, getAuthorizationHeader()).then ( (data) => {
            setEnableTagDialog(false);
            fetchData();
          }).catch (function(error) {
              axiosError(error, null, props.setAlertDialogInput);
              setEnableTagDialog(false);
            }
          );
        }
      }

      const handleChange = (event) => {
        setReason(event.target.value);
      };

      const saveColumnVisibilityChanges = (columns) => {
        console.log ("saving changes");
        props.saveColumnVisibilityChanges && props.saveColumnVisibilityChanges (columns);
      }

      const download = (url) => {
          setIsLoading(true);
          props.setTextAlertInput && props.setTextAlertInput({"show": false, id: ""});
      
          getBlob (url, getAuthorizationHeader()).then ( (data) => {
              const contentDisposition = data.headers.get("content-disposition");
              const fileNameIndex = contentDisposition.indexOf("filename=") + 10;
              //const fileNameEndIndex = contentDisposition.indexOf(":");
              const fileName = contentDisposition.substring(fileNameIndex, contentDisposition.length - 1);
      
              //   window.location.href = fileUrl;
              var fileUrl = URL.createObjectURL(data.data);
              var a = document.createElement("a");
              document.body.appendChild(a);
              a.style = "display: none";
              a.href = fileUrl;
              a.download = fileName;
              a.click();
      
              window.URL.revokeObjectURL(fileUrl);
              setIsLoading(false);
            }).catch (function(error) {
              if (error && error.response && error.response.data) {
                  props.setTextAlertInput && props.setTextAlertInput ({"show": true, "message": error.response.data.message });
              } else {
                  axiosError(error, null, props.setAlertDialogInput);
              }
              setIsLoading(false);
            }
          );
      }

      const columns = props.columns;

      useEffect(() => {
        if(props.rowSelectionChange && data && data.length) {
            console.info( rowSelection ); //read your managed row selection state
            let selected = [...selectedData];
            for (const rowId in rowSelection) {
                if (rowSelection[rowId]) { // selected
                    // check if it already exists in selected
                    var exists = selected.find (item => 
                        typeof item[props.rowId] === "number" ? 
                        item[props.rowId].toString() === rowId
                        : item[props.rowId] === rowId);
                    if (!exists) {
                        var found = data.find(item => 
                            typeof item[props.rowId] === "number" ? 
                            item[props.rowId].toString() === rowId
                            : item[props.rowId] === rowId);
                        found && selected.push (found);
                    }
                } 
            };
            // remove from selected if it is not in rowSelection anymore
            selected = selected.filter((row) => rowSelection[row[props.rowId]]);
            /*selected.map ((row, index) => {
                // if it does not exist in selected, remove it
                var found = typeof row[props.rowId] === "number" ? 
                    rowSelection[row[props.rowId].toString()] 
                    : rowSelection[row[props.rowId]];
                if (!found) {
                    selected.splice (index, 1);
                }
            });*/
            setSelectedData(selected);
            props.rowSelectionChange (selected);
        }
      }, [rowSelection]);

      const table = useMaterialReactTable({
        columns,
        data : props.data ? props.data : data, //data must be memoized or stable (useState, useMemo, defined outside of this component, etc.)
        enableRowActions: props.enableRowActions,
        enableRowSelection: props.rowSelection,
        enableSelectAll: props.enableSelectAll ?? props.rowSelection,
        enableSorting: props.enableSorting ?? true,
        positionActionsColumn: 'last',
        renderRowActions: ({ row }) => (
          <Box sx={{ display: 'flex', gap: '1rem' }}>
            {props.view && (<Tooltip title="View">
              <IconButton onClick={()=> props.view(row.original[props.rowId])}>
                <VisibilityOutlinedIcon aria-label="view"/>
              </IconButton>
            </Tooltip>)}
            <Tooltip title="Delete">
              <IconButton color="error" onClick={() => props.deletews ? openDeleteConfirmModal(row)
              : deleteRow(row.original[props.rowId])}>
                <DeleteIcon />
              </IconButton>
            </Tooltip>
            {props.showEdit && (<Tooltip title="Edit">
              <IconButton color="primary" onClick={() => props.edit ? navigate(props.edit + row.original[props.rowId]): editRow(row.original)}>
                <EditIcon />
              </IconButton>
            </Tooltip>)}
            {props.showCopy && (
              <Tooltip title="Clone">
              <IconButton color="primary" onClick={() => handleCopy(row)}>
                <ContentCopyIcon />
              </IconButton>
            </Tooltip>)
            }
            {props.showDownload && (
              <Tooltip title="Export">
              <IconButton color="primary" onClick={() => download(props.download + row.original[props.rowId])}>
                <FileDownloadOutlinedIcon />
              </IconButton>
            </Tooltip>)
            }
            {props.addtagws && (
              <Tooltip title="View/Add/Delete Tag">
              <IconButton color="primary" onClick={() => { openAddTagModal (row);}}>
                <NoteAddIcon/>
              </IconButton>
            </Tooltip>
            )}
            {props.transfer && (
              <Tooltip title={row.original.transferRequested ? "Cancel transfer request" : "Transfer ownership"}>
              <IconButton color={row.original.transferRequested ? "secondary" : "primary"} onClick={() => { props.transfer (row.original);}}>
                <IosShareIcon/>
              </IconButton>
            </Tooltip>
            )}
          </Box>
        ),
        getRowId: (row) => row[props.rowId],
        manualFiltering: props.data ? false: true,
        manualPagination: props.data ? false: true,
        manualSorting: props.data ? false: true,
        initialState: {
            showColumnFilters: props.showFilters ?? false,
            columnVisibility: columnVisibility
        },
        muiToolbarAlertBannerProps: isError
          ? {
              color: 'error',
              children: isDeleteError ? 
                <div>
                  <Row>Error deleting</Row>
                  <Row>{errorMessage}</Row>
                </div> : 
                <div>
                <Row>Error loading data</Row>
                <Row>{errorMessage}</Row>
              </div>,
            }
          : undefined,
        renderToolbarInternalActions: ({ table }) => (
         getToolbar(table)
        ),
        onColumnVisibilityChange: (updater) => {
          setColumnVisibility((prev) => updater instanceof Function ? updater(prev) : updater)
          const updatedValues =
                updater instanceof Function ? updater(columnVisibility) : updater;
          // check if remember switch is "on", then update the user settings on the server
          //rememberSettings && saveColumnVisibilityChanges(updatedValues);
        },
        onColumnFiltersChange: setColumnFilters,
        onGlobalFilterChange: setGlobalFilter,
        onPaginationChange: setPagination,
        onSortingChange: setSorting,
        onRowSelectionChange: setRowSelection,
        rowCount,
        state: {
          columnFilters,
          globalFilter,
          isLoading,
          pagination,
          showAlertBanner: isError,
          showProgressBars: isRefetching,
          sorting,
          rowSelection,
          columnVisibility,
        },
      });

      const tableDetail = useMaterialReactTable({
        columns,
        data: props.data ? props.data : data, //data must be memoized or stable (useState, useMemo, defined outside of this component, etc.)
        enableRowActions: props.enableRowActions,
        enableRowSelection: props.rowSelection,
        enableSelectAll: props.enableSelectAll ?? props.rowSelection,
        enableSorting: props.enableSorting ?? true,
        positionActionsColumn: 'last',
        renderRowActions: ({ row }) => (
          <>
          {row.original.removed && props.admin === false ? "" :
          <Box sx={{ display: 'flex', gap: '1rem' }}>
            {props.view && (<Tooltip title="View">
              <IconButton onClick={()=> props.view(row.original[props.rowId])}>
                <VisibilityOutlinedIcon aria-label="view"/>
              </IconButton>
            </Tooltip>)}
            {(row.original.retracted === true || row.original.enabled === false || row.original.removed === true) && (props.recoverws || props.recover) ? 
            <Tooltip title={props.recoverLabel ?? "Recover"}>
                  <IconButton
                        aria-label={props.recoverLabel ?? "Recover"}
                        onClick={(e) =>  {
                            recover(row.original[props.rowId], e);
                        }}
                        >
                    <RestorePageIcon />
                </IconButton>
            </Tooltip>
            : <Tooltip title={props.deletelabel ?? "Delete"}>
              <IconButton color="error" 
                 aria-label={props.deletelabel ?? "Delete"} 
                 onClick={() => props.deletews ? openDeleteConfirmModal(row)
                                : deleteRow(row.original[props.rowId])}>
                <DeleteIcon />
              </IconButton>
            </Tooltip>
            }
            {props.showEdit && (<Tooltip title="Edit">
              <IconButton color="primary" onClick={() => props.edit ? navigate(props.edit + row.original[props.rowId]): editRow(row.original)}>
                <EditIcon />
              </IconButton>
            </Tooltip>)}
            {props.showCopy && (
              <Tooltip title="Clone">
              <IconButton color="primary" onClick={() =>  handleCopy(row)}>
                <ContentCopyIcon />
              </IconButton>
            </Tooltip>)}
            {props.showDownload && (
              <Tooltip title="Export">
              <IconButton color="primary" onClick={() => download(props.download + row.original[props.rowId])}>
                <FileDownloadOutlinedIcon />
              </IconButton>
            </Tooltip>)
            }
            {props.addtagws && (
              <Tooltip title="Add Tag">
              <IconButton color="primary">
                <NoteAddIcon
                onClick={() => { openAddTagModal (row);
                }}/>
              </IconButton>
            </Tooltip>
            )}
            {props.transfer && (
              <Tooltip title={row.original.transferRequested ? "Cancel transfer request" : "Transfer ownership"}>
              <IconButton color={row.original.transferRequested ? "gray" : "primary"} onClick={() => { props.transfer (row.original);}}>
                <IosShareIcon/>
              </IconButton>
            </Tooltip>
            )}
          </Box>}
          </>
        ),
        renderDetailPanel: ({ row }) =>
            row.original.description ? <div><span>{row.original.description}</span> </div> : 
            row.original.error ?
              <div><span>
                Glycan is submitted to Glytoucan on {row.original.dateCreated}. 
                Registration failed with the following error {row.original.error}
              </span></div> : 
              row.original.glytoucanHash ? (
                <div>
                  {row.original.glytoucanID &&
                  <span>
                    Glycan is submitted to Glytoucan on {row.original.dateCreated}. 
                  </span>} 
                  {!row.original.glytoucanID &&
                  <span>
                    Glycan is submitted to Glytoucan on {row.original.dateCreated}. 
                    Glytoucan assigned temporary hash value: {row.original.glytoucanHash}
                  </span>}
              </div> 
              )
              : "No additional information",
        getRowId: (row) => row[props.rowId],
        initialState: {
            showColumnFilters: props.showFilters ?? false,
            columnVisibility: columnVisibility
        },
        manualFiltering: props.data ? false: true,
        manualPagination: props.data ? false: true,
        manualSorting: props.data ? false: true,
        muiToolbarAlertBannerProps: isError
          ? {
              color: 'error',
              children: isDeleteError ? 
                <div>
                  <Row>Error deleting</Row>
                  <Row>{errorMessage}</Row>
                </div> : 
                <div>
                <Row>Error loading data</Row>
                <Row>{errorMessage}</Row>
              </div>,
            }
          : undefined,
        muiExpandButtonProps: ({ row }) => ({
            children: row.original.error || row.original.glytoucanHash ? <InfoIcon/> : <ExpandMoreIcon/>,
        }),
        renderToolbarInternalActions: ({ table }) => (
          getToolbar(table)
        ),
        onColumnVisibilityChange: (updater) => {
          setColumnVisibility((prev) => updater instanceof Function ? updater(prev) : updater)
          const updatedValues =
                updater instanceof Function ? updater(columnVisibility) : updater;
          // check if remember switch is "on", then update the user settings on the server
          //rememberSettings && saveColumnVisibilityChanges(updatedValues);
        },
        onColumnFiltersChange: setColumnFilters,
        onGlobalFilterChange: setGlobalFilter,
        onPaginationChange: setPagination,
        onSortingChange: setSorting,
        onRowSelectionChange: setRowSelection,
        rowCount,
        state: {
          columnFilters,
          globalFilter,
          isLoading,
          pagination,
          showAlertBanner: isError,
          showProgressBars: isRefetching,
          sorting,
          rowSelection,
          columnVisibility,
        },
      });

      const getToolbar = (table) => {
        return (
          <Box>
            <MRT_ToggleGlobalFilterButton table={table} />
            <MRT_ToggleFiltersButton table={table} />
            <MRT_ShowHideColumnsButton table={table} />
            <MRT_ToggleDensePaddingButton table={table} />
            <MRT_ToggleFullScreenButton table={table} />
            {props.saveColumnVisibilityChanges && (
              <Tooltip title="Save column visibility settings">
                <IconButton onClick={()=>saveColumnVisibilityChanges(columnVisibility)}>
                  <SaveIcon />
                </IconButton>
              </Tooltip>
            )}
            {props.downloadTable && (
              <Tooltip title="Download table data">
              <Button style={{marginLeft: '5px'}} className="gg-btn-blue-sm" onClick={()=> props.downloaTable}>Download</Button>
              </Tooltip>
            )}
            {props.deleteAll && (
              <Tooltip title="Delete all selected">
              <Button style={{marginLeft: '5px'}} className="gg-btn-blue-sm" onClick={()=> setShowDeleteAllModal (true)}>Delete selected</Button>
              </Tooltip>
            )}
          </Box>
        )
      }

      const clientTable = useMaterialReactTable({
        columns,
        data: props.data ? props.data : [], //data must be memoized or stable (useState, useMemo, defined outside of this component, etc.)
        enableRowActions: props.enableRowActions,
        enableRowSelection: props.rowSelection,
        enableSelectAll: props.enableSelectAll ?? props.rowSelection,
        positionActionsColumn: 'last',
        globalFilterFn: 'contains',
        renderRowActions: ({ row }) => (
          <Box sx={{ display: 'flex', gap: '1rem' }}>
            {props.view && (<Tooltip title="View">
              <IconButton onClick={()=> props.view(row.original[props.rowId])}>
                <VisibilityOutlinedIcon aria-label="view"/>
              </IconButton>
            </Tooltip>)}
            {(row.original.retracted === true || row.original.enabled === false || row.original.removed === true) && (props.recoverws || props.recover) ? 
            <Tooltip title={props.recoverLabel ?? "Recover"}>
                  <IconButton
                        aria-label={props.recoverLabel ?? "Recover"}
                        onClick={(e) =>  {
                            recover(row.original[props.rowId], e);
                        }}
                        >
                    <RestorePageIcon />
                </IconButton>
            </Tooltip>
            : <Tooltip title={props.deletelabel ?? "Delete"}>
              <IconButton color="error" 
                 aria-label={props.deletelabel ?? "Delete"} 
                 onClick={() => props.deletews ? openDeleteConfirmModal(row)
                                : deleteRow(row.original[props.rowId])}>
                <DeleteIcon />
              </IconButton>
            </Tooltip>
            }
            {props.showEdit && (<Tooltip title="Edit">
              <IconButton color="primary" onClick={() => props.edit ? navigate(props.edit + row.original[props.rowId]): editRow(row.original)}>
                <EditIcon />
              </IconButton>
            </Tooltip>)}
            {props.showCopy && (
              <Tooltip title="Clone">
              <IconButton color="primary" onClick={() =>  handleCopy(row)}>
                <ContentCopyIcon />
              </IconButton>
            </Tooltip>)}
            {props.showDownload && (
              <Tooltip title="Export">
              <IconButton color="primary" onClick={() => download(props.download + row.original[props.rowId])}>
                <FileDownloadOutlinedIcon />
              </IconButton>
            </Tooltip>)
            }
            {props.addtagws && (
              <Tooltip title="Add Tag">
              <IconButton color="primary">
                <NoteAddIcon
                onClick={() => { openAddTagModal (row);
                }}/>
              </IconButton>
            </Tooltip>
            )}
          </Box>
        ),
        renderToolbarInternalActions: ({ table }) => (
          getToolbar(table)
        ),
        onColumnVisibilityChange: (updater) => {
          setColumnVisibility((prev) => updater instanceof Function ? updater(prev) : updater)
          const updatedValues =
                updater instanceof Function ? updater(columnVisibility) : updater;
          // check if remember switch is "on", then update the user settings on the server
          //rememberSettings && saveColumnVisibilityChanges(updatedValues);
        },
        getRowId: (row) => row[props.rowId],
        initialState: {
            showColumnFilters: props.showFilters ?? false,
            columnVisibility: columnVisibility,
        },
        state: {
          columnVisibility,
        }
      });

    return (
    <>
        <ConfirmationModal
            showModal={showDeleteModal}
            onCancel={() => setShowDeleteModal(false)}
            onConfirm={confirmDelete}
            title={"Confirm " + (props.deletelabel ? props.deletelabel : "Delete")}
            body={"Are you sure you want to " + (props.deletelabel ? props.deletelabel : "delete") + "?"}
        />

        <ConfirmationModal
          showModal={showRetractModal}
          onCancel={() => {
            setShowRetractModal(false);
          }}
          onConfirm={confirmDelete}
          title="Confirm Retraction"
          body={
            <>
              <Form.Group
                as={Row}
                controlId="reason"
                className="gg-align-center mb-3"
            >
                <Col xs={4} lg={4} style={{ textAlign: "left" }}>
                <FormLabel label="Reason" className={"required-asterik"}/>
                </Col>
                <Col xs={8} lg={8}>
                <Form.Control
                    type="text"
                    name="reason"
                    placeholder="Reason for retraction"
                    value={reason}
                    maxLength={255}
                    onChange={handleChange}
                    required
                    className={"custom-text-fields"}
                  />
                </Col>
          </Form.Group>
            </>
          }
        />

        <ConfirmationModal
            showModal={showDeleteAllModal}
            onCancel={() => setShowDeleteAllModal(false)}
            onConfirm={deleteSelectedRows}
            title="Confirm Delete"
            body="Are you sure you want to delete all selected?"
        />  

        <ConfirmationModal
          showModal={enableTagDialog}
          onCancel={() => {
            setEnableTagDialog(false);
          }}
          onConfirm={() => handleAddTag()}
          title="Tag"
          body={
            <>
              <TagEdit validate={validate} setValidate={setValidate}
                setTags={updateTags}
                setAlertDialogInput={props.setAlertDialogInput}
                gettagws={props.gettagws}
                data={tags}
                addButton={true}
              />
            </>
          }
        />

        <MaterialReactTable table={props.data ? clientTable: props.detailPanel ? tableDetail: table} />
    </>
    );
}

Table.propTypes = {
    authCheckAgent: PropTypes.func,  // required, token check
    setAlertDialogInput: PropTypes.func,   // required, error dialog 
    setTextAlertInput: PropTypes.func, // optional, error to show above the page
    data: PropTypes.array,  // optional, if data is not retrieved from the web service
    columns: PropTypes.array,  // required, columns to show
    enableRowActions: PropTypes.bool,  // whether to show actions column (with delete action by default)
    enableSorting: PropTypes.bool, // whether the table should allow sorting 
    ws: PropTypes.string,  // get api
    deletews: PropTypes.string,   // delete api
    delete: PropTypes.func, // delete function for client side tables
    edit: PropTypes.string,   // edit page
    showEdit: PropTypes.bool,   // whether to add edit icon to actions
    copy: PropTypes.string, // copy page
    onCopy: PropTypes.func,          // optional: called with the row instead of navigating to `copy`
    showCopy: PropTypes.bool, // whether to add copy icon to actions
    download: PropTypes.string, // download action
    showDownload: PropTypes.bool, // whether to add download icon to actions
    downloadTable: PropTypes.func, // download table function to add to the toolbar
    initialSortColumn: PropTypes.string,   // required, name of the column to sort initially
    rowSelection: PropTypes.oneOfType([PropTypes.bool, PropTypes.func]),  // whether to show row selection checkboxes
    setSelectedRows: PropTypes.func,
    rowId: PropTypes.string, // required, which field to use as the row identifier
    selected: PropTypes.object, // optional, already selected row id map
    selectedRows: PropTypes.array, // optional, already selected rows
    columnFilters: PropTypes.array, //optional, initial column filters on the table
    addtagws: PropTypes.string,  //optional, addtag api
    gettagws: PropTypes.string, // optional, gettag api
    deleteAll: PropTypes.bool, // whether to put deleteSelected button or not
    deleteAllws: PropTypes.string, // delete multiple items API
    rowSelectionChange: PropTypes.func, // function to handle row selection
    enableSelectAll: PropTypes.bool // whether to allow select all for tables with selection
  };

export default Table;