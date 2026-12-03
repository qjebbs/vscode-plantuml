import { IRender, RenderTask } from './interfaces'
import { Diagram } from '../diagram/diagram';
import { config } from '../config';
import { localize } from '../common';
import { addFileIndex } from '../tools';
import { httpWrapper } from './httpWrapper';
import { HTTPError } from './httpErrors';

interface Dictionary<T> {
    [key: string]: T;
}

type Request = typeof httpWrapper;
type ReadServer = (diagram: Diagram) => string;

export class PlantumlServer implements IRender {
    private noPOSTEndpoints: Dictionary<boolean> = {};
    private postSupportiveEndpoints: Dictionary<boolean> = {};

    constructor(
        private request: Request = httpWrapper,
        private readServer: ReadServer = diagram => config.server(diagram.parentUri)
    ) {
    }

    /**
     * Indicates the exporter should limt concurrency or not.
     * @returns boolean
     */
    limitConcurrency(): boolean {
        return false;
    }
    /**
     * formats return an string array of formats that the exporter supports.
     * @returns an array of supported formats
     */
    formats(): string[] {
        return [
            "png",
            "svg",
            "txt",
            "pdf"
        ];
    }
    /**
     * export a diagram to file or to Buffer.
     * @param diagram The diagram to export.
     * @param format format of export file.
     * @param savePath if savePath is given, it exports to a file, or, to Buffer.
     * @returns ExportTask.
     */
    render(diagram: Diagram, format: string, savePath: string): RenderTask {
        let server = this.readServer(diagram);
        if (!server) {
            return <RenderTask>{
                processes: [],
                promise: Promise.reject(localize(53, null)),
            };
        }
        let allPms = [...Array(diagram.pageCount).keys()].map(
            (index) => {
                let savePath2 = savePath ? addFileIndex(savePath, index, diagram.pageCount) : "";
                let endpoint = `${server}\0${format}`;
                if (this.noPOSTEndpoints[endpoint]) {
                    // Some official PlantUML Server endpoints do not support POST.
                    return this.request("GET", server, diagram, format, index, savePath2);
                } else {
                    return this.request("POST", server, diagram, format, index, savePath2)
                        .then(buf => {
                            this.postSupportiveEndpoints[endpoint] = true
                            return buf
                        })
                        .catch(
                            err => {
                                if (err instanceof HTTPError && err.isResponeError && !this.postSupportiveEndpoints[endpoint]) {
                                    // do not retry POST again, if the server gave unexpected respone
                                    this.noPOSTEndpoints[endpoint] = true
                                    // fallback to GET
                                    return this.request("GET", server, diagram, format, index, savePath2)
                                }
                                return Promise.reject(err)
                            }
                        )
                }
            },
            Promise.resolve(Buffer.alloc(0))
        );
        return <RenderTask>{
            processes: [],
            promise: Promise.all(allPms),
        }
    }
    getMapData(diagram: Diagram, savePath: string): RenderTask {
        return this.render(diagram, "map", savePath);
    }
}
export const plantumlServer = new PlantumlServer();
