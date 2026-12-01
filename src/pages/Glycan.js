import React, { useReducer, useState, useMemo, useEffect } from "react";
import { Form, Row, Col, Button } from "react-bootstrap";
import { Feedback, FormLabel } from "../components/FormControls";
import moleculeExamples from "../data/moleculeExamples";
import ExampleSequenceControl from "../components/ExampleSequenceControl";
import Container from "@mui/material/Container";
import { Card } from "react-bootstrap";
import { PageHeading } from "../components/FormControls";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Box, ListItemText, MenuItem, Select, Slider } from "@mui/material";
import GlycoGlyph from "../components/GlycoGlyph";
import { Loading } from "../components/Loading";
import { getAuthorizationHeader, getJson, postJson } from "../utils/api";
import TextAlert from "../components/TextAlert";
import DialogAlert from "../components/DialogAlert";
import { axiosError } from "../utils/axiosError";
import Composition from "../components/Composition";
import FeedbackWidget from "../components/FeedbackWidget";
import Tag from "../components/Tag";
import { Dialog, DialogContent, DialogActions, DialogTitle, IconButton, Typography, Tooltip } from "@mui/material";
import CloseIcon from '@mui/icons-material/Close';
import DeleteIcon from '@mui/icons-material/Delete';
import VisibilityIcon from '@mui/icons-material/Visibility';
import { MaterialReactTable, useMaterialReactTable } from "material-react-table";
import CompositionFormatDialog from "../components/CompositionFormatDialog";
import compositionMarks from "../data/compositiontype.json";


const PAGE_HEADINGS = {
    "composition-string": {
        title: "Add Glycans by Composition",
        subTitle: "Select the composition format and enter one composition per line",
    },
};
const DEFAULT_HEADING = { title: "Add Glycan", subTitle: "Please provide the information for the new glycan." };

const BUILT_IN_ENCODINGS = [
    {
        value: "composition-pp",
        name: "ProteinProspector Encoding",
        description: "Composition notation used by ProteinProspector",
        compositionType: "PROTEINPROSPECTOR",
    },
    {
        value: "composition-gg",
        name: "GlycoGenius Encoding",
        description: "Composition notation used by GlycoGenius",
        compositionType: "GLYCOGENIUS",
    },
];

const COMPOSITION_KINDS = ["BASE", "GLYGEN", "DEFINED"];

const Glycan = (props) => {

    const [searchParams] = useSearchParams();
    let type = searchParams ? searchParams.get("type") : "sequence";
    const [subType, setSubType] = useState ("");
    const [compositionFormats, setCompositionFormats] = useState ([]);
    const [viewFormatId, setViewFormatId] = useState (null);
    const [compositionKind, setCompositionKind] = useState ("BASE");
    
   const formatOptions = useMemo(() => [
        ...compositionFormats.map((f) => ({
            value: "format:" + f.id, id: f.id, name: f.name, description: f.description, example: f.example, builtIn: false
        })),
        ...BUILT_IN_ENCODINGS.map((b) => ({ ...b, builtIn: true })),
    ], [compositionFormats]);
    const selectedFormat = formatOptions.find((o) => o.value === subType);
    const compositionLabel = selectedFormat ? selectedFormat.name : "Compositions";

    useEffect(props.authCheckAgent, []);

    useEffect(() => {
        if (type !== "composition-string") return;
        getJson("api/data/getcompositionformats", getAuthorizationHeader()).then(({ data }) => {
            const list = data.data || [];
            setCompositionFormats(list);
            // start with the first format, or a built-in encoding when there is none
            setSubType((current) => current || (list.length > 0 ? "format:" + list[0].id : BUILT_IN_ENCODINGS[0].value));
        }).catch(function(error) {
            setSubType((current) => current || BUILT_IN_ENCODINGS[0].value);
            axiosError(error, null, setAlertDialogInput);
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [type]);

    useEffect(() => {
        if (type !== "composition-string") return;
        getJson("api/setting/getsettings", getAuthorizationHeader()).then(({ data }) => {
            (data.data || []).forEach((setting) => {
                if (setting.name && setting.name.toLowerCase() === "compositiontype" && COMPOSITION_KINDS.includes(setting.value)) {
                    setCompositionKind(setting.value);
                }
            });
        }).catch(function(error) {
            axiosError(error, null, setAlertDialogInput);
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [type]);

    const saveCompositionKind = () => {
        postJson("api/setting/updatesetting", { name: "compositionType", value: compositionKind }, getAuthorizationHeader()).catch(function(error) {
            axiosError(error, null, setAlertDialogInput);
        });
    };

    const [glycoGlyphDialog, setGlycoGlyphDialog] = useState(type ? type === "draw" : false);
    const [compositionDialog, setCompositionDialog] = useState(false);
    const [showComposition, setShowComposition] = useState(type ? type === "composition" : false);
    const [validate, setValidate] = useState(false);
    const [showLoading, setShowLoading] = useState(false);
    const [readOnly, setReadOnly] = useState(false);
    const [error, setError] = useState(false);
    const [tag, setTag] = useState("");
    const [alertDialogInput, setAlertDialogInput] = useReducer(
        (state, newState) => ({ ...state, ...newState }),
        { show: false, id: "" }
    );

    const [textAlertInput, setTextAlertInput] = useReducer(
    (state, newState) => ({ ...state, ...newState }),
    { show: false, id: "" }
    );
    const navigate = useNavigate();

    const initialState = {
        glytoucanId: "",
        sequence: "",
        sequenceType: "GLYCOCT",
        glycoGlyphName: "",
        composition: [],
        compositionType : [],
        compositionString: ""
    };

    const reducer = (state, newState) => ({ ...state, ...newState });
    const [userSelection, setUserSelection] = useReducer(reducer, initialState);

    const handleChange = e => {
        const name = e.target.name;
        const newValue = e.target.value;
        setTextAlertInput({"show": false, id: ""});
    
        if ((name === "sequence" || name === "glytoucanId") && newValue.trim().length > 1) {
            setValidate(false);
        }
        setUserSelection({ [name]: newValue });
    };

    const handleClassSelect = e => {
        const select = e.target.options[e.target.selectedIndex].value;
        setUserSelection({ sequenceType: select });
    };

    const handleCompositionTypeChange = e => {
      setUserSelection ({compositionString: ""});
      setSubType (e.target.value);
    };

     const toLines = (text) =>
      text.split(/\r\n|[\n\r\u000B\u000C\u0085\u2028\u2029]/)
          .map((s) => s.trim())
          .filter((s) => s.length > 0);

    const handleSubmit = e => {
        props.authCheckAgent();
        setValidate(false);
        let t=null;
        e && e.preventDefault();
        if (type === "sequence") {
            if (userSelection.sequence === "" || userSelection.sequence.trim().length < 1) {
                setValidate(true);
                setError(true);
                return;
            }
        } else if (type === "glytoucan") {
            if (userSelection.glytoucanId === "" || userSelection.glytoucanId.trim().length < 1) {
                setValidate(true);
                setError(true);
                return;
            }
        } else if (type === "composition") {
            if (userSelection.composition === "" || userSelection.composition.length < 1) {
              setValidate(true);
              setError(true);
              setShowComposition(false);
              return;
          }
        } else if (type === "composition-string") {
            if (!selectedFormat) {
                setError(true);
                setTextAlertInput ({"show": true, "message": "Please select a composition format"});
                return;
            }
            t = selectedFormat.builtIn ? selectedFormat.compositionType : null;
            if (userSelection.compositionString === "" || userSelection.compositionString.trim().length < 1) {
              setValidate(true);
              setError(true);
              setShowComposition(false);
              return;
          }
        } 

        const glycan = { 
            sequence: userSelection.sequence,
            glytoucanID: userSelection.glytoucanId,
            composition: userSelection.composition && userSelection.composition.length > 0 ? userSelection.composition : 
                  userSelection.compositionString && userSelection.compositionString.trim().length > 0 ? toLines(userSelection.compositionString) : null,
            format: userSelection.sequenceType,
            compositionFormat: type === "composition-string" && selectedFormat && !selectedFormat.builtIn
                  ? { id: selectedFormat.id, name: selectedFormat.name } : null,
            compositionKind: type === "composition-string" && selectedFormat && !selectedFormat.builtIn
                 ? compositionKind : null}
        
        addGlycan(glycan, t);
        
    };

    const handleBackToDraw = e => {
        setError(false);
        setTextAlertInput({"show": false, id: ""});
        setGlycoGlyphDialog(true);
    }

    function handleSequenceChange(inputSequence) {    
        setTextAlertInput({"show": false, id: ""});
        setUserSelection({ sequence: inputSequence, sequenceType: "GLYCOCT" });
    }

    function addGlycan(glycan, type=null) {
        setShowLoading(true);
        setError(false);
        props.authCheckAgent();

        if (glycan.composition && glycan.composition.length > 0) {
          const comps = glycan.composition;
          const gList = comps.map ((comp, index) => {
            if (comp.trim().length > 0) {
              const g = { 
                composition: comp.trim(),
                type: (userSelection.compositionType && userSelection.compositionType[index]) ? userSelection.compositionType[index]
                      : (glycan.compositionKind ? glycan.compositionKind : null),
                compositionFormat: glycan.compositionFormat ? glycan.compositionFormat : null,
              }
              return g;
            }
          });
          // clean up the list
          const cleanList = [];
          gList.forEach(element => {
            if (element) cleanList.push(element);
          });
          let url = "api/data/addglycanfromlist?tag=" + encodeURIComponent(tag);
          if (type) url += "&compositionType="+type;
            postJson (url, cleanList, getAuthorizationHeader()).then ( (data) => {
              addGlycanSuccess(data);
            }).catch (function(error) {
              if (error && error.response && error.response.data) {
                  if (type === "draw") {
                      setGlycoGlyphDialog(false);
                  } 
                  setError(true);
                  setTextAlertInput ({"show": true, "message": error.response.data["message"]});
              } else {
                  axiosError(error, null, setAlertDialogInput);
              }
              setShowLoading(false);
              setShowComposition(false);
            }
          );
        }  else {
          let url = "api/data/addglycan?tag=" + encodeURIComponent(tag);
          if (type) url += "?compositionType="+type;
          if (!type && userSelection.compositionType && userSelection.compositionType.length > 0 && userSelection.compositionType[0]) 
              url += "?compositionType="+userSelection.compositionType[0];
          postJson (url, glycan, getAuthorizationHeader()).then ( (data) => {
              addGlycanSuccess(data);
            }).catch (function(error) {
              if (error && error.response && error.response.data) {
                  if (type === "draw") {
                      setGlycoGlyphDialog(false);
                  }
                  setError(true);
                  setTextAlertInput ({"show": true, "message": error.response.data["message"]});
              } else {
                  axiosError(error, null, setAlertDialogInput);
              }
              setShowLoading(false);
              setShowComposition(false);
            }
          );
        }
    }

    function addGlycanSuccess() {
        setShowLoading(false);
        navigate("/glycans");
    }

    const deleteComposition = (comp) => {
      var compositions = userSelection.composition;
      const index = compositions.findIndex ((item) => item === comp);
      var updated = [
          ...compositions.slice(0, index),
          ...compositions.slice(index + 1)
      ];
      var compTypes = userSelection.compositionType;
      var updatedTypes = [
        ...compTypes.slice(0, index),
        ...compTypes.slice(index + 1)
      ];
      setUserSelection ({"composition": updated});
      setUserSelection ({"compositionType" : updatedTypes});
    }

    const addComposition = ( comp, type ) => {
      if (comp.composition && comp.composition.trim().length > 0) {
        var compositions = [...userSelection.composition];
        var compTypes = [...userSelection.compositionType]
        const index = compositions.findIndex ((item) => item === comp.composition.trim());
        if (index === -1) { // not found
          compositions.push(comp.composition.trim());
          compTypes.push(type)
          setUserSelection ({"composition": compositions});
          setUserSelection ({"compositionType" : compTypes});
        }
      }
    }

    const compColumns = useMemo(
      () => [
        {
          header: 'Composition List',
          enableColumnFilter: false,
          enableSorting: false,
          enableHiding: false,
          Cell: ({ row, index }) => (
          <div key={index} style={{ textAlign: "left" }}>
              <div>
                  {row.original}
              </div>
          </div>
          ),
        },
      ],
      [],
    );

    const compositionTable= useMaterialReactTable({
      columns: compColumns,
      data: userSelection.composition ?? [],
      enableFilters: false,
      enableRowActions: true,
      positionActionsColumn: 'last',
      renderRowActions: ({ row }) => (
        <Box sx={{ display: 'flex'}}>
          <Tooltip title="Delete">
              <IconButton color="error">
                <DeleteIcon 
                onClick={()=> {
                    deleteComposition (row.original)
                }}/>
              </IconButton>
            </Tooltip>
        </Box>
      ),
      renderToolbarInternalActions: ({ table }) => (
        getToolbar(table)
      ),
      getRowId: (row) => row
    });

    const getToolbar = (table) => {
      return (
        <Box>
            <Tooltip title="Create a new composition and add it to the list">
            <Button className="gg-btn-blue-reg"
                  onClick={()=>setCompositionDialog(true)}>Add Composition</Button>
            </Tooltip>
        </Box>
      )
    }

    return (
        <>
        <FeedbackWidget setAlertDialogInput={setAlertDialogInput}/>
        <GlycoGlyph
            show={glycoGlyphDialog}
            glySequenceChange={handleSequenceChange}
            glySequence={userSelection.sequence}
            setInputValue={setUserSelection}
            inputValue={userSelection}
            title={"GlycoGlyph"}
            setOpen={(input) => {
                setGlycoGlyphDialog(input)
            }}
            submit={(input) => addGlycan(input)}
        />
        {type === "composition" && (
          <Dialog
            maxWidth={'md'}
            fullWidth={true}
            style={{ margin: 40 }}
            aria-labelledby="parent-modal-title"
            aria-describedby="parent-modal-description"
            scroll="paper"
            centered
            open={showComposition}
            onClose={(event, reason) => {
                setShowComposition(false);
                navigate ("/glycans");
            }}>
          <DialogTitle id="parent-modal-title">
              <Typography id="parent-modal-title" variant="h6" component="h2">
              Add Compositions
              </Typography>
          </DialogTitle>
          <IconButton
              aria-label="close"
              onClick={() => {
                setShowComposition(false);
                navigate ("/glycans");
              }}
              sx={{
                  position: 'absolute',
                  right: 8,
                  top: 8,
                  color: (theme) => theme.palette.grey[500],
              }}
              >
            <CloseIcon />
          </IconButton>
          <DialogContent dividers>
                 <Loading show={showLoading}></Loading>
                 <div className="gg-align-center mb-3">
                  <MaterialReactTable table={compositionTable} />
                </div>
                  <Col xs={12} lg={9}>
                  <Form.Group>
                    <FormLabel label="Add Tag"/>
                      <Tag validate={validate} setValidate={setValidate}
                          setTag={setTag}
                          setAlertDialogInput={setAlertDialogInput}
                          gettagws="api/data/getalltags"
                      />
                    </Form.Group>
                  </Col>
          </DialogContent>
          <DialogActions>
              <Button className="gg-btn-outline-reg"
                  onClick={()=> {
                      setShowComposition(false);
                      navigate ("/glycans");
                  }}>Cancel</Button>
              <Button className="gg-btn-blue-reg"
                  onClick={()=>handleSubmit()}>Add Glycans</Button>
          </DialogActions>
            
          </Dialog>
        )}
         <Composition
            show={compositionDialog}
            setAlertDialogInput={setAlertDialogInput}
            title={"Glycan Composition"}
            setOpen={(input) => {
                setCompositionDialog(input)
            }}
            submit={(input, type) => addComposition(input, type)}
        />
        {viewFormatId !== null && (
          <CompositionFormatDialog
            mode="view"
            formatId={viewFormatId}
            existingFormats={compositionFormats}
            setAlertDialogInput={setAlertDialogInput}
            onClose={() => setViewFormatId(null)}
            onSaved={() => setViewFormatId(null)}
          />
        )}
        <Container maxWidth="xl">
            <div className="page-container">
            <PageHeading title={(PAGE_HEADINGS[type] || DEFAULT_HEADING).title}
                          subTitle={(PAGE_HEADINGS[type] || DEFAULT_HEADING).subTitle} />
            <Card>
            <Card.Body>
            <div className="mt-4 mb-4">
            <TextAlert alertInput={textAlertInput}/>
            <DialogAlert
                alertInput={alertDialogInput}
                setOpen={input => {
                    setAlertDialogInput({ show: input });
                }}
                />
            <Form>
                { type === "glytoucan" && (
                <Form.Group
                  as={Row}
                  controlId="glytoucanId"
                  className="gg-align-center mb-3"
                >
                  <Col xs={12} lg={9}>
                    <FormLabel label="GlyTouCan ID" className="required-asterik"/>
                    <Form.Control
                      type="text"
                      name="glytoucanId"
                      placeholder="Enter GlyTouCan ID of the glycan"
                      value={userSelection.glytoucanId}
                      onChange={handleChange}
                      minLength={8}
                      maxLength={10}
                      required={true}
                      isInvalid={validate}
                    />
                    <Feedback message="Please enter a valid Glytoucan ID" />
                    </Col>
                    <Col xs={12} lg={9}>
                      <FormLabel label="Add Tag"/>
                        <Tag validate={validate} setValidate={setValidate}
                            setTag={setTag}
                            setAlertDialogInput={setAlertDialogInput}
                            gettagws="api/data/getalltags"
                        />
                    </Col>
                </Form.Group>) }
                { type === "composition-string" && (
                <Form.Group
                  as={Row}
                  controlId="composition"
                  className="gg-align-center mb-3"
                >
                  <Col xs={12} lg={9}>
                    <FormLabel label="Composition format"/>
                     <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "30px" }}>
                      <Select
                        fullWidth
                        size="small"
                        value={selectedFormat ? selectedFormat.value : ""}
                        onChange={handleCompositionTypeChange}
                        renderValue={() => (selectedFormat ? selectedFormat.name : "")}
                        inputProps={{ "aria-label": "Composition format" }}
                        MenuProps={{ PaperProps: { sx: { maxWidth: 700 } } }}
                      >
                        {formatOptions.map((option) => (
                          <MenuItem key={option.value} value={option.value} sx={{ whiteSpace: "normal" }}>
                            <ListItemText
                              primary={option.name}
                              secondary={option.description || undefined}
                              secondaryTypographyProps={{ sx: { whiteSpace: "normal" } }}
                            />
                          </MenuItem>
                        ))}
                      </Select>
                      <Tooltip title={selectedFormat && !selectedFormat.builtIn
                                  ? "View the details of this format"
                                  : "Details are not available for this encoding"}>
                        <span>
                          <IconButton
                            aria-label="View composition format details"
                            disabled={!selectedFormat || selectedFormat.builtIn}
                            onClick={() => setViewFormatId(selectedFormat.id)}>
                            <VisibilityIcon />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </div>
                    <FormLabel label="Compositions" className="required-asterik"/>
                    <Form.Control
                      as="textarea"
                      rows="10"
                      name="compositionString"
                      placeholder="Enter composition of glycan, one composition per line"
                      value={userSelection.compositionString}
                      onChange={handleChange}
                      required={true}
                      isInvalid={validate}
                    />
                    <Feedback message="Please enter a valid composition value" />
                    <Row>
                      <Col className="gg-align-left">
                          {selectedFormat && selectedFormat.builtIn && (
                            <ExampleSequenceControl
                              setInputValue={id => {
                                setUserSelection({ compositionString: id });
                              }}
                              inputValue={moleculeExamples.glycan[subType].examples}
                            />
                          )}
                          {selectedFormat && !selectedFormat.builtIn && selectedFormat.example && (
                            <Button variant="link" className="p-0"
                              onClick={() => setUserSelection({ compositionString: selectedFormat.example })}>
                              Use example: {selectedFormat.example}
                            </Button>
                          )}
                      </Col>
                    </Row>
                    </Col>
                    {selectedFormat && !selectedFormat.builtIn && (
                    <Col xs={12} lg={9}>
                    <div style={{ marginTop: "30px", marginBottom: "30px" }}>
                      <FormLabel label="Composition Type"/>
                      <Row>
                        <Col xs={12} md={8}>
                          <Box sx={{ px: 4 }}>
                            <Slider
                              aria-label="Composition Type"
                              value={COMPOSITION_KINDS.indexOf(compositionKind)}
                              valueLabelDisplay="off"
                              step={1}
                              min={0}
                              max={2}
                              marks={compositionMarks}
                              onChange={(event, newValue) => setCompositionKind(COMPOSITION_KINDS[newValue])}
                              sx={{
                                  "& .MuiSlider-mark": {
                                      width: 10,
                                      height: 10,
                                      backgroundColor: '#1976d2',
                                  },
                              }}
                            />
                          </Box>
                        </Col>
                        <Col xs={12} md={4} style={{ display: "flex", justifyContent: "flex-end" }}>
                          <Tooltip title="Save composition type selection as default">
                            <Button className="gg-btn-outline-reg" onClick={saveCompositionKind}>Save as default</Button>
                          </Tooltip>
                        </Col>
                      </Row>
                      {compositionMarks[COMPOSITION_KINDS.indexOf(compositionKind)] &&
                       compositionMarks[COMPOSITION_KINDS.indexOf(compositionKind)].description && (
                        <h6>{compositionMarks[COMPOSITION_KINDS.indexOf(compositionKind)].description}</h6>
                      )}
                    </div>
                    </Col>
                    )}
                    
                    <Col xs={12} lg={9}>
                      <FormLabel label="Add Tag"/>
                        <Tag validate={validate} setValidate={setValidate}
                            setTag={setTag}
                            setAlertDialogInput={setAlertDialogInput}
                            gettagws="api/data/getalltags"
                        />
                    </Col>
                </Form.Group>) }
                {/* Sequence Type */}
                { type === "sequence" && (
                <Form.Group
                  as={Row}
                  controlId="sequenceType"
                  className="gg-align-center mb-3"
                >
                  <Col xs={12} lg={9}>
                    <FormLabel label="Sequence Format" className="required-asterik" />
                    <Form.Control
                      as="select"
                      name="sequenceType"
                      placeholder="GlycoCT (first dropdown by default)"
                      value={userSelection.sequenceType}
                      onChange={handleClassSelect}
                      disabled={readOnly}
                      required={true}
                    >
                      <option value="GLYCOCT">GlycoCT</option>
                      <option value="GWS">GlycoWorkbench</option>
                      <option value="WURCS">WURCS</option>
                      
                    </Form.Control>
                    <Feedback message="Sequence Format is required"></Feedback>
                  </Col>
                </Form.Group> )}
                {/* Sequence */}
                { type === "sequence" && (
                <Form.Group
                  as={Row}
                  controlId="sequence"
                  className="gg-align-center mb-3"
                >
                  <Col xs={12} lg={9}>
                    <FormLabel label="Sequence" className="required-asterik" />
                    <Form.Control
                      as="textarea"
                      rows="5"
                      name="sequence"
                      placeholder="Enter glycan sequence"
                      value={userSelection.sequence}
                      onChange={handleChange}
                      required={true}
                      isInvalid={validate}
                      maxLength={5000}
                      readOnly={readOnly}
                    />
                    <Feedback message="Please enter Valid Sequence" />
                    <Row>
                      <Col className="gg-align-left">
                        {userSelection.sequenceType && !readOnly && (
                          <ExampleSequenceControl
                            setInputValue={id => {
                              setUserSelection({ sequence: id });
                            }}
                            inputValue={moleculeExamples.glycan[userSelection.sequenceType].examples}
                          />
                        )}
                      </Col>
                      <Col className="text-right text-muted">
                        {userSelection.sequence && userSelection.sequence.length > 0
                          ? userSelection.sequence.length
                          : "0"}
                        /5000
                      </Col>
                    </Row>
                </Col>
                <Col xs={12} lg={9}>
                      <FormLabel label="Add Tag"/>
                        <Tag validate={validate} setValidate={setValidate}
                            setTag={setTag}
                            setAlertDialogInput={setAlertDialogInput}
                            gettagws="api/data/getalltags"
                        />
                    </Col>
                </Form.Group>)}
                {/* type === "draw" && (
                    <Form.Group
                    as={Row}
                    className="gg-align-center mb-3"
                  >
                    <Col xs="auto">
                        <Button
                          className="gg-btn-blue"
                          onClick={() => setGlycoGlyphDialog(true)}>
                          Draw with Glyco Glyph
                        </Button>
                    </Col>
                </Form.Group>
                )*/}  
            </Form>
            <Loading show={showLoading}></Loading>
            </div>

            <div className="text-center mb-2">
                <Button onClick={()=> navigate("/glycans")}
                    className="gg-btn-outline mt-2 gg-mr-20 btn-to-lower">Back to Glycans</Button>
                { (type !== "draw" || !error) &&
                <Button variant="contained" className="gg-btn-blue mt-2 gg-ml-20" onClick={handleSubmit}>
                Submit
                </Button> }
                { type === "draw" && error && 
                <Button variant="contained" className="gg-btn-blue mt-2 gg-ml-20" onClick={handleBackToDraw}>
                Draw Glycan
                </Button> }
            </div>
            </Card.Body>
          </Card>
        </div>
      </Container>
        </>
    );
}

export default Glycan;