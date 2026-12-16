import { Container } from "@mui/material";
import { useEffect, useReducer, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FormLabel, PageHeading } from "../components/FormControls";
import { Button, Card, Col, Form, Row } from "react-bootstrap";
import DialogAlert from "../components/DialogAlert";
import { ResumableUploader} from "../components/ResumableUploader";
import { Loading } from "../components/Loading";
import stringConstants from "../data/stringConstants.json";
import { getAuthorizationHeader, postJson } from "../utils/api";
import TextAlert from "../components/TextAlert";
import { axiosError } from "../utils/axiosError";
import Tag from "../components/Tag";
import FeedbackWidget from "../components/FeedbackWidget";
import ExcelParameters from "../components/ExcelParameters";
import CompositionFormatPicker from "../components/CompositionFormatPicker";

const GlycanFromFile = props => {

  const [searchParams] = useSearchParams();
  let type = (searchParams && searchParams.get("type")) || "gws";

  useEffect(() => {
      props.authCheckAgent();

      // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [showLoading, setShowLoading] = useState(false);
  const [uploadedGlycanFile, setUploadedGlycanFile] = useState();
  const [excelParameters, setExcelParameters] = useState({"columnNo": 1, "startRow": 1, "sheetNumber" : 1, "sheetName": null});
  const [alertDialogInput, setAlertDialogInput] = useReducer(
    (state, newState) => ({ ...state, ...newState }),
    { show: false, id: "" }
  );
  const [textAlertInput, setTextAlertInput] = useReducer(
    (state, newState) => ({ ...state, ...newState }),
    { show: false, id: "" }
    );

  const [compositionFormatId, setCompositionFormatId] = useState(null);   // excel-comp: the format the compositions are written in
  const [compositionType, setCompositionType] = useState("BASE");          // excel-comp: BASE, GLYGEN or DEFINED
  const [tag, setTag] = useState("");
  const [validate, setValidate] = useState(false);
  const navigate = useNavigate();

  const defaultFileType = "*/*";
  const TABLEMAKER_API = process.env.REACT_APP_API_URL;

  const fileDetails = {
    fileType: defaultFileType
  };

  function handleSubmit(e) {
    e.preventDefault();
    setTextAlertInput({"show": false, id: ""});

    if (type === "excel-comp" && !compositionFormatId) {
        setTextAlertInput({"show": true, "message": "Please select a composition format"});
        return;
    }
    setShowLoading(true);
    let file = {
        identifier: uploadedGlycanFile.identifier,
        originalName: uploadedGlycanFile.originalName,
        fileFolder: uploadedGlycanFile.fileFolder,
        fileFormat: uploadedGlycanFile.fileFormat,
        excelParameters: excelParameters
    }

    let url = stringConstants.api.addglycanfromfile + "?filetype=" + type.toUpperCase() + "&tag=" + encodeURIComponent(tag);
    if (type === "excel-comp") {
        url += "&compositionFormatId=" + compositionFormatId + "&compositionType=" + compositionType;
    }

    postJson (url, 
        file, getAuthorizationHeader()).then ( (data) => {
        setShowLoading(false);
        navigate("/glycans");
      }).catch (function(error) {
        if (error && error.response && error.response.data) {
            setTextAlertInput ({"show": true, "message": error.response.data["message"]});
        } else {
            axiosError(error, null, setAlertDialogInput);
        }
        setShowLoading(false);
      }
    );
  }

  const getLabel = () => {
    if (type === "excel") {
      return "Upload an Excel file with GlyTouCan Accessions";
    } if (type === "excel-comp") {
      return "Upload an Excel file with compositions";
    } else if (type === "glycogeniusdb") {
        return "Upload a GlycoGenius DB (Excel) file";
    } else if (type === "glycogeniusresult") {
      return "Upload a GlycoGenius Result (Excel) file";
    } else if (type === "gws") {
      return "Upload a Glycoworkbench file";
    } else if (type === "ppcomposition") {
      return "Upload ProteinProspector file";
    } else if (type === "wurcs") {
      return "Upload a file with WURCS sequences";
    } else {
      return "Upload a Glycan file";
    }
  }

  return (
    <>
    <FeedbackWidget setAlertDialogInput={setAlertDialogInput}/>
      <Container maxWidth="xl">
        <div className="page-container">
          <PageHeading
            title="Add Glycans From File"
            subTitle="Add glycans to your list by uploading a file using one of the specified file formats."
          />
          <DialogAlert
                alertInput={alertDialogInput}
                setOpen={input => {
                    setAlertDialogInput({ show: input });
                }}
            />
          <Card>
            <Card.Body>
            <TextAlert alertInput={textAlertInput}/>
              <Form noValidate onSubmit={e => handleSubmit(e)} className="mt-4 mb-4">

                {/* File Upload */}
                <Form.Group as={Row} controlId="fileUploader" className="gg-align-center mb-35">
                  <Col xs={12} lg={9}>
                    <FormLabel label={getLabel()} className="required-asterik" />
                    <ResumableUploader
                      headerObject={getAuthorizationHeader()}
                      fileType={fileDetails.fileType}
                      uploadService={TABLEMAKER_API + stringConstants.api.upload}
                      maxFiles={1}
                      setUploadedFile={setUploadedGlycanFile}
                      required={true}
                    />
                  </Col>
                  {(type === "excel" || type === "excel-comp" ||
                      type === "glycogeniusdb" || type === "glycogeniusresult") && 
                  <>
                  <ExcelParameters setParameters={setExcelParameters} type={type}/>
                  </>}
                  {(type === "excel-comp" || type === "glycogeniusdb" || type === "glycogeniusresult") && 
                  <Col xs={12} lg={9}>
                    <CompositionFormatPicker
                      formatId={compositionFormatId}
                      setFormatId={setCompositionFormatId}
                      compositionType={compositionType}
                      setCompositionType={setCompositionType}
                      setAlertDialogInput={setAlertDialogInput}
                      typeOnly={type !== "excel-comp"}
                    />
                  </Col>}
                  <Col xs={12} lg={9}>
                  <FormLabel label="Add Tag"/>
                    <Tag validate={validate} setValidate={setValidate}
                        setTag={setTag}
                        setAlertDialogInput={setAlertDialogInput}
                        gettagws="api/data/getalltags"
                    />
                  </Col>
                </Form.Group>

                <div className="text-center">
                  <Button onClick={()=> navigate("/glycans")} 
                    className="gg-btn-blue5 gg-btn-outline mt-2 gg-mr-20"> Back to Glycans</Button>

                  <Button
                    type="submit"
                    disabled={!uploadedGlycanFile}
                    className="gg-btn-blue mt-2 gg-ml-20"
                  >
                    Submit
                  </Button>
                </div>
                <Loading show={showLoading}></Loading>
              </Form>
            </Card.Body>
          </Card>
        </div>
      </Container>
    </>
  );
};

export { GlycanFromFile };
